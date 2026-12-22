import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as client, type Socket } from 'socket.io-client';
import { createHostServer } from '../apps/host-server/src/server';
import type { AddressInfo } from 'node:net';
const server = createHostServer();
let base: string;
beforeAll(async () => { await new Promise<void>(resolve => server.http.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${(server.http.address() as AddressInfo).port}`; });
afterAll(async () => { await new Promise<void>(resolve => server.io.close(() => resolve())); });
describe('host skeleton', () => {
  it('reports health and rejects unknown endpoints', async () => { const response = await fetch(`${base}/health`); expect(await response.json()).toMatchObject({ status: 'ok', service: 'trpg-host' }); expect((await fetch(`${base}/worlds`)).status).toBe(404); });
  it('accepts a Socket.IO connection', async () => { const socket: Socket = client(base); try { const hello = await new Promise<{ service: string }>((resolve, reject) => { socket.on('system:hello', resolve); socket.on('connect_error', reject); }); expect(hello.service).toBe('trpg-host'); const pong = await socket.timeout(1000).emitWithAck('system:ping'); expect(pong).toMatchObject({ status: 'ok' }); } finally { socket.disconnect(); } });
});
