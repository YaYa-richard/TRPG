import { resolve } from 'node:path';

export interface HostConfig { host: string; port: number; databasePath: string }

/** Parse configuration once at startup and fail early on invalid input. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): HostConfig {
  const host = env.TRPG_HOST?.trim() || '127.0.0.1';
  const rawPort = env.TRPG_PORT ?? '3000';
  if (!/^\d+$/.test(rawPort)) throw new Error('TRPG_PORT 必须是 1 到 65535 的整数');
  const port = Number(rawPort);
  if (port < 1 || port > 65535) throw new Error('TRPG_PORT 必须是 1 到 65535 的整数');
  const databasePath = resolve(env.TRPG_DATABASE_PATH?.trim() || 'data/trpg.sqlite');
  return { host, port, databasePath };
}
