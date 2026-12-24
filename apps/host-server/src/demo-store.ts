import { randomInt, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { applyDemoAction, initialDemoState, projectDemoState, type DemoAction, type DemoCharacter, type DemoResult, type DemoState, type RollDie, type VisibleDemoState } from '../../../packages/trpg-core/src/demo';

interface StoredEvent { fingerprint: string; result: PublicDemoResult }
export interface PublicDemoResult { state: VisibleDemoState; message: string; roll?: number; target?: number; success?: boolean }
/** Synchronous SQLite transactions serialize each session's authoritative transitions. */
export class DemoStore {
  constructor(private readonly db: DatabaseSync, private readonly rollDie: RollDie = sides => randomInt(1, sides + 1)) {}
  create(character: DemoCharacter): { sessionId: string; state: VisibleDemoState } {
    const state = initialDemoState(character); const sessionId = randomUUID(); const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('INSERT OR IGNORE INTO worlds(id, name, created_at) VALUES (?, ?, ?)').run(state.worldId, '雨夜旧宅（演示）', now);
      this.db.prepare('INSERT INTO game_sessions(id, world_id, created_at) VALUES (?, ?, ?)').run(sessionId, state.worldId, now);
      this.db.prepare('INSERT INTO world_state(session_id, version, state_json) VALUES (?, ?, ?)').run(sessionId, state.version, JSON.stringify(state));
      this.db.exec('COMMIT'); return { sessionId, state: projectDemoState(state) };
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  get(sessionId: string): VisibleDemoState {
    return projectDemoState(this.read(sessionId));
  }
  act(sessionId: string, requestId: string, expectedVersion: number, action: DemoAction): PublicDemoResult {
    if (!requestId || requestId.length > 128 || !Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || !action || typeof action !== 'object' || !['move', 'investigate', 'talk'].includes(action.type) || typeof action.targetId !== 'string' || !action.targetId || action.targetId.length > 128) throw new Error('请求无效');
    const fingerprint = JSON.stringify({ expectedVersion, type: action.type, targetId: action.targetId });
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const previous = this.db.prepare('SELECT event_json FROM event_logs WHERE session_id = ? AND request_id = ?').get(sessionId, requestId) as { event_json: string } | undefined;
      if (previous) {
        const saved = JSON.parse(previous.event_json) as StoredEvent;
        if (saved.fingerprint !== fingerprint) throw new Error('请求 ID 已被其他行动使用');
        this.db.exec('COMMIT'); return saved.result;
      }
      const state = this.read(sessionId);
      if (state.version !== expectedVersion) throw new Error('状态已更新，请同步后重新行动');
      const transition: DemoResult = applyDemoAction(state, action, this.rollDie);
      const { state: next, ...result } = transition;
      const response: PublicDemoResult = { ...result, state: projectDemoState(next) };
      const update = this.db.prepare('UPDATE world_state SET version = ?, state_json = ? WHERE session_id = ? AND version = ?').run(next.version, JSON.stringify(next), sessionId, expectedVersion);
      if (update.changes !== 1) throw new Error('状态已更新，请同步后重新行动');
      this.db.prepare('INSERT INTO event_logs(session_id, request_id, state_version, event_json, created_at) VALUES (?, ?, ?, ?, ?)').run(sessionId, requestId, next.version, JSON.stringify({ fingerprint, result: response } satisfies StoredEvent), new Date().toISOString());
      this.db.exec('COMMIT'); return response;
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  private read(sessionId: string): DemoState {
    const row = this.db.prepare('SELECT state_json FROM world_state WHERE session_id = ?').get(sessionId) as { state_json: string } | undefined;
    if (!row) throw new Error('存档不存在');
    return JSON.parse(row.state_json) as DemoState;
  }
}
