import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { Server } from 'socket.io';
import type { DemoStore } from './demo-store';
import { handleDemoHttp } from './demo-http';

function tokenMatches(actual: unknown, expected: string): boolean {
  if (typeof actual !== 'string') return false;
  const a = Buffer.from(actual); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
/** Managed desktop mode protects host endpoints with the process-specific secret. */
export function createHostServer(options: { token?: string; demoStore?: DemoStore } = {}) {
  const http = createServer((req, res) => {
    if (options.demoStore && req.url?.startsWith('/demo/')) {
      if (options.token && !tokenMatches(req.headers.authorization, `Bearer ${options.token}`)) { res.writeHead(401); res.end(); return; }
      void handleDemoHttp(req, res, options.demoStore, !!options.token); return;
    }
    if (req.method === 'GET' && req.url === '/health') {
      if (options.token && !tokenMatches(req.headers.authorization, `Bearer ${options.token}`)) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'unauthorized' })); return;
      }
      const body = JSON.stringify({ status: 'ok', service: 'trpg-host', version: '0.1.0' });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', ...(options.token ? {} : { 'Access-Control-Allow-Origin': '*' }) });
      res.end(body); return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  });
  const io = new Server(http, { cors: { origin: ['http://localhost:1420', 'http://127.0.0.1:1420', 'tauri://localhost', 'http://tauri.localhost', 'https://tauri.localhost'] } });
  if (options.token) io.use((socket, next) => tokenMatches(socket.handshake.auth?.token, options.token!) ? next() : next(new Error('unauthorized')));
  io.on('connection', socket => {
    socket.emit('system:hello', { service: 'trpg-host' });
    socket.on('system:ping', (ack: unknown) => { if (typeof ack === 'function') ack({ service: 'trpg-host', status: 'ok' }); });
  });
  return { http, io };
}
