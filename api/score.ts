// POST /api/score { device, name, total, title }：ランキングに載せる（結果画面の「ランキングに載せる」）

import { submit } from './_lib/board.js';
import { json, redisStore } from './_lib/store.js';

export async function POST(req: Request): Promise<Response> {
  const store = redisStore();
  if (!store) return json({ error: 'not_ready' }, 503);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'body' }, 400);
  }
  try {
    const r = await submit(store, (body ?? {}) as Record<string, unknown>);
    return 'error' in r ? json(r, 400) : json(r);
  } catch {
    return json({ error: 'server' }, 500);
  }
}
