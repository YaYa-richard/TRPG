import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { openDatabase } from '../apps/host-server/src/database';
import { DemoStore } from '../apps/host-server/src/demo-store';
import { createHostServer } from '../apps/host-server/src/server';
const db = openDatabase(':memory:');
const host = createHostServer({ token: 'secret', demoStore: new DemoStore(db, () => 30) });
let base: string;
const headers = { Authorization: 'Bearer secret', 'Content-Type': 'application/json' };
beforeAll(async () => { await new Promise<void>(resolve => host.http.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${(host.http.address() as AddressInfo).port}`; });
afterAll(async () => { await new Promise<void>(resolve => host.io.close(() => resolve())); db.close(); });
describe('single-player local API', () => {
  it('requires authentication and serves only player-visible results', async () => {
    const createBody = JSON.stringify({ character: { name: '小林', investigation: 60 } });
    expect((await fetch(`${base}/demo/sessions`, { method: 'POST', body: createBody })).status).toBe(401);
    const created = await fetch(`${base}/demo/sessions`, { method: 'POST', headers, body: createBody });
    expect(created.status).toBe(200); const initial = await created.json();
    expect(JSON.stringify(initial)).not.toContain('便条');
    const actionUrl = `${base}/demo/sessions/${initial.sessionId}/actions`;
    const action = async (requestId: string, expectedVersion: number, type: string, targetId: string) => fetch(actionUrl, { method: 'POST', headers, body: JSON.stringify({ requestId, expectedVersion, action: { type, targetId } }) });
    expect((await action('move', 0, 'move', 'study')).status).toBe(200);
    const found = await (await action('search', 1, 'investigate', 'wooden-box')).json();
    expect(found).toMatchObject({ success: true, roll: 30, state: { version: 2 } });
    expect((await action('stale', 1, 'move', 'entrance')).status).toBe(409);
    const restored = await (await fetch(`${base}/demo/sessions/${initial.sessionId}`, { headers })).json();
    expect(restored.state).toEqual(found.state);
  });
  it('rejects malformed data and foreign browser origins', async () => {
    expect((await fetch(`${base}/demo/sessions`, { method: 'POST', headers, body: '{' })).status).toBe(400);
    expect((await fetch(`${base}/demo/sessions`, { method: 'POST', headers: { ...headers, Origin: 'https://example.com' }, body: '{}' })).status).toBe(403);
  });
});
