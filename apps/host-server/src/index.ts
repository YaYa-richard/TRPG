import { createHostServer } from './server';
import { loadConfig } from './config';
import { openDatabase } from './database';

try {
  const config = loadConfig();
  const db = openDatabase(config.databasePath);
  const { http, io } = createHostServer();
  let stopping = false;
  http.on('error', error => {
    console.error(JSON.stringify({ level: 'error', event: 'host_error', message: error.message }));
    if (!stopping) { stopping = true; io.close(); db.close(); process.exitCode = 1; }
  });
  http.listen(config.port, config.host, () => console.log(JSON.stringify({ level: 'info', event: 'host_started', host: config.host, port: config.port })));
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => {
    if (stopping) return;
    stopping = true;
    console.log(JSON.stringify({ level: 'info', event: 'host_stopping', signal }));
    io.close(() => { db.close(); process.exitCode = 0; });
  });
} catch (error) {
  console.error(JSON.stringify({ level: 'error', event: 'startup_failed', message: error instanceof Error ? error.message : String(error) }));
  process.exitCode = 1;
}
