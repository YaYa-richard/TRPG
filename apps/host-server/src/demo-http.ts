import type { IncomingMessage, ServerResponse } from 'node:http';
import { DemoStore } from './demo-store';
import type { DemoAction, DemoCharacter } from '../../../packages/trpg-core/src/demo';

const allowedOrigins = new Set(['http://localhost:1420', 'http://127.0.0.1:1420']);
const sessionPattern = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const sessionRoute = new RegExp(`^/demo/sessions/(${sessionPattern})(/actions)?$`, 'i');
function reply(res: ServerResponse, status: number, data: unknown) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store' }); res.end(body);
}
async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const parts: Buffer[] = []; let size = 0;
  for await (const part of req) {
    const chunk = Buffer.isBuffer(part) ? part : Buffer.from(part); size += chunk.length;
    if (size > 8192) throw new Error('请求内容过大');
    parts.push(chunk);
  }
  let result: unknown;
  try { result = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new Error('请求格式无效'); }
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('请求格式无效');
  return result as Record<string, unknown>;
}
/** Local single-player only; multiplayer identity and player-specific access are not implemented. */
export async function handleDemoHttp(req: IncomingMessage, res: ServerResponse, store: DemoStore, managed: boolean): Promise<void> {
  const origin = req.headers.origin;
  if (origin && (!allowedOrigins.has(origin) || managed)) { reply(res, 403, { error: '来源不允许' }); return; }
  if (origin && allowedOrigins.has(origin)) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' }); res.end(); return; }
  try {
    if (req.method === 'POST' && req.url === '/demo/sessions') {
      const body = await readJson(req); const character = body.character;
      if (!character || typeof character !== 'object' || Array.isArray(character)) throw new Error('请求格式无效');
      const { name, investigation } = character as Record<string, unknown>;
      if (typeof name !== 'string' || typeof investigation !== 'number') throw new Error('角色名称或调查技能无效');
      reply(res, 200, store.create({ name, investigation } as DemoCharacter)); return;
    }
    const match = sessionRoute.exec(req.url ?? '');
    if (match && !match[2] && req.method === 'GET') { reply(res, 200, { state: store.get(match[1]) }); return; }
    if (match && match[2] && req.method === 'POST') {
      const body = await readJson(req);
      if (typeof body.requestId !== 'string' || typeof body.expectedVersion !== 'number' || !body.action || typeof body.action !== 'object' || Array.isArray(body.action)) throw new Error('请求格式无效');
      const action = body.action as Record<string, unknown>;
      if ((action.type !== 'move' && action.type !== 'investigate' && action.type !== 'talk') || typeof action.targetId !== 'string') throw new Error('行动无效');
      reply(res, 200, store.act(match[1], body.requestId, body.expectedVersion, { type: action.type, targetId: action.targetId } as DemoAction)); return;
    }
    reply(res, 404, { error: '接口不存在' });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const known = ['请求内容过大', '请求格式无效', '角色名称或调查技能无效', '请求无效', '行动无效', '暂不支持这个行动', '无法前往该场景', '当前场景没有这个可调查对象', '当前场景没有这个人物', '存档不存在', '状态已更新，请同步后重新行动', '请求 ID 已被其他行动使用'];
    if (!known.includes(message)) { console.error(JSON.stringify({ level: 'error', event: 'demo_request_failed' })); reply(res, 500, { error: '处理失败，请查看主机日志' }); return; }
    reply(res, message === '存档不存在' ? 404 : message.startsWith('状态已更新') || message.startsWith('请求 ID') ? 409 : 400, { error: message });
  }
}
