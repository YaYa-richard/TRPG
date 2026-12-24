import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { describe, expect, it } from 'vitest';

describe('managed host lifecycle', () => {
  it('uses an OS assigned port, requires its secret, and exits when its parent pipe closes', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'trpg-managed-'));
    const child: ChildProcessWithoutNullStreams = spawn(process.execPath, ['--import', 'tsx', 'apps/host-server/src/index.ts'], {
      env: { ...process.env, TRPG_MANAGED: '1', TRPG_HOST: '0.0.0.0', TRPG_PORT: 'invalid', TRPG_DATABASE_PATH: join(dir, 'state.sqlite') },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const lines = createInterface({ input: child.stdout });
    try {
      const [line] = await Promise.race([once(lines, 'line'), once(child, 'exit').then(() => { throw new Error('host exited before ready'); })]);
      const ready = JSON.parse(String(line));
      expect(ready.event).toBe('host_ready'); expect(ready.port).toBeGreaterThan(0); expect(ready.token).toMatch(/^[a-f0-9]{64}$/);
      const url = `http://127.0.0.1:${ready.port}/health`;
      expect((await fetch(url)).status).toBe(401);
      expect((await fetch(url, { headers: { Authorization: `Bearer ${ready.token}` } })).status).toBe(200);
      const exited = once(child, 'exit'); child.stdin.end();
      const [code] = await exited; expect(code).toBe(0);
    } finally { lines.close(); if (child.exitCode === null) child.kill(); rmSync(dir, { recursive: true, force: true }); }
  }, 15000);
  it('reports startup failure when the database path is a directory', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'trpg-managed-error-'));
    const child = spawn(process.execPath, ['--import', 'tsx', 'apps/host-server/src/index.ts'], {
      env: { ...process.env, TRPG_MANAGED: '1', TRPG_DATABASE_PATH: dir },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stderr = ''; let stdout = '';
    child.stderr.setEncoding('utf8'); child.stderr.on('data', chunk => { stderr += chunk; });
    child.stdout.setEncoding('utf8'); child.stdout.on('data', chunk => { stdout += chunk; });
    try {
      const [code] = await once(child, 'exit');
      expect(code).toBe(1); expect(stderr).toContain('startup_failed'); expect(stdout).not.toContain('host_ready');
    } finally { if (child.exitCode === null) child.kill(); rmSync(dir, { recursive: true, force: true }); }
  }, 15000);
});
