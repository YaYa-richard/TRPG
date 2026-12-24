import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createHostServer } from './server';
import { loadConfig } from './config';
import { openDatabase } from './database';
import { DemoStore } from './demo-store';

try {
  const managed = process.env.TRPG_MANAGED === '1';
  const config = loadConfig(managed ? { ...process.env, TRPG_HOST: '127.0.0.1', TRPG_PORT: '3000' } : process.env);
  const token = managed ? randomBytes(32).toString('hex') : undefined;
  const db = openDatabase(config.databasePath);
  const { http, io } = createHostServer({ token, demoStore: new DemoStore(db) });
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    io.close(() => { db.close(); process.exitCode = 0; });
  };
  http.on('error', error => {
    console.error(JSON.stringify({ level: 'error', event: 'host_error', message: error.message }));
    if (!stopping) { stopping = true; io.close(); db.close(); process.exitCode = 1; }
  });
  // In managed mode the OS assigns a port; inherited stdin closes if the parent dies.
  if (managed) { process.stdin.resume(); process.stdin.once('end', stop); process.stdin.once('error', stop); }
  http.listen(managed ? 0 : config.port, managed ? '127.0.0.1' : config.host, () => {
    if (managed) console.log(JSON.stringify({ event: 'host_ready', port: (http.address() as AddressInfo).port, token }));
    else console.log(JSON.stringify({ level: 'info', event: 'host_started', host: config.host, port: config.port }));
  });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, stop);
} catch (error) {
  console.error(JSON.stringify({ level: 'error', event: 'startup_failed', message: error instanceof Error ? error.message : String(error) }));
  process.exitCode = 1;
}
