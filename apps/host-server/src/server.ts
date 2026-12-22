import { createServer } from 'node:http';
import { Server } from 'socket.io';

/** No game or administration endpoints are exposed in this skeleton. */
export function createHostServer() {
  const http = createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ status: 'ok', service: 'trpg-host', version: '0.1.0' }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  });
  const io = new Server(http, { cors: { origin: ['http://localhost:1420', 'http://127.0.0.1:1420', 'tauri://localhost', 'http://tauri.localhost', 'https://tauri.localhost'] } });
  io.on('connection', socket => {
    socket.emit('system:hello', { service: 'trpg-host' });
    socket.on('system:ping', (ack: unknown) => { if (typeof ack === 'function') ack({ service: 'trpg-host', status: 'ok' }); });
  });
  return { http, io };
}
