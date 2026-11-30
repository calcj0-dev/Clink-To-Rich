// GET /api/ranking?period=all|week&device=<端末の記号>：ランキング（50位まで）と、その端末の順位

import { DEVICE_RE } from '../shared/ranking.js';
import { board } from './_lib/board.js';
import { json, redisStore } from './_lib/store.js';

export async function GET(req: Request): Promise<Response> {
  const store = redisStore();
  if (!store) return json({ error: 'not_ready' }, 503);
  const q = new URL(req.url).searchParams;
  const period = q.get('period') === 'week' ? 'week' : 'all';
  const device = q.get('device');
  try {
    return json(await board(store, period, device && DEVICE_RE.test(device) ? device : null));
  } catch {
    return json({ error: 'server' }, 500);
  }
}
