// POST /api/name { device, name }：ランキングの名前を変える（タイトル画面で名前を変えたとき）

import { DEVICE_RE } from '../shared/ranking.js';
import { rename } from './_lib/board.js';
import { json, redisStore } from './_lib/store.js';

export async function POST(req: Request): Promise<Response> {
  const store = redisStore();
  if (!store) return json({ error: 'not_ready' }, 503);
  let body: { device?: unknown; name?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return json({ error: 'body' }, 400);
  }
  if (typeof body.device !== 'string' || !DEVICE_RE.test(body.device) || typeof body.name !== 'string') return json({ error: 'body' }, 400);
  try {
    const r = await rename(store, body.device, body.name);
    return 'error' in r ? json(r, 400) : json(r);
  } catch {
    return json({ error: 'server' }, 500);
  }
}
