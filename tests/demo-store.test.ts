import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../apps/host-server/src/database';
import { DemoStore } from '../apps/host-server/src/demo-store';

describe('single-player rules and persistence', () => {
  it('plays an original scenario without AI, restores it, and never leaks a locked clue', () => {
    const dir = mkdtempSync(join(tmpdir(), 'trpg-demo-')); const path = join(dir, 'save.sqlite');
    let db = openDatabase(path);
    try {
      let rolls = 0;
      let store = new DemoStore(db, () => { rolls++; return 42; });
      const initial = store.create({ name: '调查员', investigation: 60 });
      expect(initial.state.scene.name).toBe('旧宅门厅'); expect(initial.state.clues).toEqual([]);
      expect(JSON.stringify(initial.state)).not.toContain('便条');
      const moved = store.act(initial.sessionId, 'move-1', 0, { type: 'move', targetId: 'study' });
      expect(moved.state.scene.objects).toEqual([{ id: 'wooden-box', name: '木箱' }]);
      const found = store.act(initial.sessionId, 'investigate-1', 1, { type: 'investigate', targetId: 'wooden-box' });
      expect(found).toMatchObject({ roll: 42, target: 60, success: true, state: { version: 2 } });
      expect(found.state.clues[0].text).toContain('午夜');
      expect(store.act(initial.sessionId, 'investigate-1', 1, { type: 'investigate', targetId: 'wooden-box' })).toEqual(found);
      expect(rolls).toBe(1);
      expect(() => store.act(initial.sessionId, 'investigate-1', 2, { type: 'move', targetId: 'entrance' })).toThrow('请求 ID');
      expect(() => store.act(initial.sessionId, 'stale', 1, { type: 'move', targetId: 'entrance' })).toThrow('同步');
      db.close(); db = openDatabase(path); store = new DemoStore(db);
      expect(store.get(initial.sessionId)).toEqual(found.state);
      expect((db.prepare('SELECT COUNT(*) AS count FROM event_logs WHERE session_id = ?').get(initial.sessionId) as { count: number }).count).toBe(2);
    } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
  });
  it('allows a public NPC conversation only in its scene', () => {
    const db = openDatabase(':memory:');
    try {
      const store = new DemoStore(db); const session = store.create({ name: 'A', investigation: 50 });
      expect(session.state.scene.npcs).toEqual([{ id: 'caretaker', name: '守夜人' }]);
      const reply = store.act(session.sessionId, 'talk', 0, { type: 'talk', targetId: 'caretaker' });
      expect(reply.message).toContain('守夜人'); expect(reply.state.version).toBe(1);
      store.act(session.sessionId, 'move', 1, { type: 'move', targetId: 'study' });
      expect(() => store.act(session.sessionId, 'talk-elsewhere', 2, { type: 'talk', targetId: 'caretaker' })).toThrow('当前场景');
      expect(store.get(session.sessionId).version).toBe(2);
    } finally { db.close(); }
  });
  it('rolls back state when event log insertion fails', () => {
    const db = openDatabase(':memory:');
    try {
      const store = new DemoStore(db, () => 20); const session = store.create({ name: 'A', investigation: 50 });
      db.exec("CREATE TRIGGER reject_event BEFORE INSERT ON event_logs BEGIN SELECT RAISE(ABORT, 'test failure'); END");
      expect(() => store.act(session.sessionId, 'request', 0, { type: 'move', targetId: 'study' })).toThrow('test failure');
      expect(store.get(session.sessionId)).toEqual(session.state);
      expect((db.prepare('SELECT COUNT(*) AS count FROM event_logs').get() as { count: number }).count).toBe(0);
    } finally { db.close(); }
  });
  it('validates targets before rolling and records failed checks', () => {
    const db = openDatabase(':memory:');
    try {
      let rolls = 0; const store = new DemoStore(db, () => { rolls++; return 99; });
      const session = store.create({ name: 'A', investigation: 50 });
      expect(() => store.act(session.sessionId, 'bad', 0, { type: 'investigate', targetId: 'wooden-box' })).toThrow('当前场景');
      expect(rolls).toBe(0); expect(store.get(session.sessionId).version).toBe(0);
      store.act(session.sessionId, 'move', 0, { type: 'move', targetId: 'study' });
      const failed = store.act(session.sessionId, 'search', 1, { type: 'investigate', targetId: 'wooden-box' });
      expect(failed).toMatchObject({ success: false, roll: 99, state: { version: 2, clues: [] } });
      expect(rolls).toBe(1);
    } finally { db.close(); }
  });
});
