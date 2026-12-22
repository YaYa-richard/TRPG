import { createHostServer } from './server';
const port = Number(process.env.TRPG_PORT ?? 3000);
const host = process.env.TRPG_HOST ?? '127.0.0.1';
const { http, io } = createHostServer();
http.listen(port, host, () => console.log(`TRPG host listening on http://${host}:${port}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { io.close(() => process.exit(0)); });
