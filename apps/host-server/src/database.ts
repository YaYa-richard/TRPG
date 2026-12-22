import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** The database is private to the host. Migrations run atomically at startup. */
export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)');
      const applied = db.prepare('SELECT version FROM schema_migrations WHERE version = ?').get(1);
      if (!applied) {
        db.exec(`CREATE TABLE worlds (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL);
          CREATE TABLE game_sessions (id TEXT PRIMARY KEY, world_id TEXT NOT NULL REFERENCES worlds(id), created_at TEXT NOT NULL);
          CREATE TABLE world_state (session_id TEXT PRIMARY KEY REFERENCES game_sessions(id), version INTEGER NOT NULL CHECK(version >= 0), state_json TEXT NOT NULL);
          CREATE TABLE event_logs (id INTEGER PRIMARY KEY, session_id TEXT NOT NULL REFERENCES game_sessions(id), request_id TEXT NOT NULL, state_version INTEGER NOT NULL, event_json TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(session_id, request_id));`);
        db.prepare('INSERT INTO schema_migrations(version, applied_at) VALUES (?, ?)').run(1, new Date().toISOString());
      }
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return db;
  } catch (error) { db.close(); throw error; }
}
