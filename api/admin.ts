// 管理用（オーナーだけ。合言葉＝Vercel の環境変数 ADMIN_TOKEN）。2026-11-30 オーナー決定：目で見て、載った点数を消せる
//   GET  /api/admin?period=all|week      載っている記録の一覧
//   POST /api/admin { device }           その端末の記録を消す

import { DEVICE_RE } from '../shared/ranking.js';
import { adminDelete, adminList } from './_lib/board.js';
import { isAdmin, json, redisStore } from './_lib/store.js';

export async function GET(req: Request): Promise<Response> {
  if (!isAdmin(req)) return json({ error: 'forbidden' }, 403);
  const store = redisStore();
  if (!store) return json({ error: 'not_ready' }, 503);
  const period = new URL(req.url).searchParams.get('period') === 'week' ? 'week' : 'all';
  try {
    return json({ rows: await adminList(store, period) });
  } catch {
    return json({ error: 'server' }, 500);
  }
}

export async function POST(req: Request): Promise<Response> {
  if (!isAdmin(req)) return json({ error: 'forbidden' }, 403);
  const store = redisStore();
  if (!store) return json({ error: 'not_ready' }, 503);
  let body: { device?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return json({ error: 'body' }, 400);
  }
  if (typeof body.device !== 'string' || !DEVICE_RE.test(body.device)) return json({ error: 'body' }, 400);
  try {
    await adminDelete(store, body.device);
    return json({ ok: true });
  } catch {
    return json({ error: 'server' }, 500);
  }
}
