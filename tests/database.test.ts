import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../apps/host-server/src/database';
import { loadConfig } from '../apps/host-server/src/config';

describe('host persistence', () => {
  it('migrates once, persists data and enforces foreign keys', () => {
    const directory = mkdtempSync(join(tmpdir(), 'trpg-test-'));
    try {
      const path = join(directory, 'db.sqlite');
      let db = openDatabase(path);
      db.prepare('INSERT INTO worlds VALUES (?, ?, ?)').run('w1', 'Test', 'now');
      expect(() => db.prepare('INSERT INTO game_sessions VALUES (?, ?, ?)').run('s', 'missing', 'now')).toThrow();
      db.close();
      db = openDatabase(path);
      expect(db.prepare('SELECT name FROM worlds WHERE id = ?').get('w1')).toMatchObject({ name: 'Test' });
      expect(db.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get()).toMatchObject({ count: 1 });
      db.close();
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it('validates host configuration', () => {
    expect(loadConfig({ TRPG_PORT: '4000' }).port).toBe(4000);
    expect(() => loadConfig({ TRPG_PORT: '3000oops' })).toThrow();
    expect(() => loadConfig({ TRPG_PORT: '65536' })).toThrow();
  });
});
