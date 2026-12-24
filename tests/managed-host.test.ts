import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as client } from 'socket.io-client';
import { createHostServer } from '../apps/host-server/src/server';
import type { AddressInfo } from 'node:net';
const server = createHostServer({ token: 'test-secret' });
let base: string;
beforeAll(async () => { await new Promise<void>(resolve => server.http.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${(server.http.address() as AddressInfo).port}`; });
afterAll(async () => { await new Promise<void>(resolve => server.io.close(() => resolve())); });
describe('managed host authentication', () => {
  it('rejects missing and incorrect secrets and accepts the correct one', async () => {
    expect((await fetch(`${base}/health`)).status).toBe(401);
    expect((await fetch(`${base}/health`, { headers: { Authorization: 'Bearer wrong' } })).status).toBe(401);
    expect((await fetch(`${base}/health`, { headers: { Authorization: 'Bearer test-secret' } })).status).toBe(200);
  });
  it('rejects unauthenticated socket connections and permits authenticated ones', async () => {
    const bad = client(base, { reconnection: false, auth: { token: 'wrong' } });
    try { expect(await new Promise<string>(resolve => bad.on('connect_error', e => resolve(e.message)))).toBe('unauthorized'); } finally { bad.disconnect(); }
    const good = client(base, { reconnection: false, auth: { token: 'test-secret' } });
    try { expect(await new Promise<{service:string}>((resolve, reject) => { good.on('system:hello', resolve); good.on('connect_error', reject); })).toEqual({service:'trpg-host'}); } finally { good.disconnect(); }
  });
});
