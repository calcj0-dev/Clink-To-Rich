// データの置き場（Upstash Redis。Vercel の Marketplace でつないだもの）。
// つなぐと Vercel が環境変数 KV_REST_API_URL・KV_REST_API_TOKEN を入れる。なければ null（ランキングは「準備中」）

import { Redis } from '@upstash/redis';
import type { Store } from './board.js';

export function redisStore(): Store | null {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  // 文字は文字のまま受け取る（「1234」という名前が数に、JSON が中身に読みかえられないように）
  const r = new Redis({ url, token, automaticDeserialization: false });
  return {
    async zscore(key, member) {
      const v = await r.zscore(key, member);
      return v === null || v === undefined ? null : Number(v);
    },
    async zaddGt(key, score, member) {
      await r.zadd(key, { gt: true }, { score, member });
    },
    async zrevTop(key, n) {
      const flat = (await r.zrange(key, 0, n - 1, { rev: true, withScores: true })) as (string | number)[];
      const out: { member: string; score: number }[] = [];
      for (let i = 0; i + 1 < flat.length; i += 2) out.push({ member: String(flat[i]), score: Number(flat[i + 1]) });
      return out;
    },
    async zrevrank(key, member) {
      const v = await r.zrevrank(key, member);
      return v === null || v === undefined ? null : Number(v);
    },
    async zrem(key, member) {
      await r.zrem(key, member);
    },
    async hset(key, field, value) {
      await r.hset(key, { [field]: value });
    },
    async hmget(key, fields) {
      return readHmget(await r.hmget(key, ...fields), fields);
    },
    async hdel(key, field) {
      await r.hdel(key, field);
    },
    async expire(key, seconds) {
      await r.expire(key, seconds);
    },
  };
}

/**
 * HMGET の答えを、fields と同じ順の「文字 or null」の並びにする。
 * 文字のまま受け取る設定（automaticDeserialization: false）だと、答えは fields と同じ順の並び（["名前", null, …]）で来る。
 * 読みかえる設定だと { 端末の記号: 名前 } の組で来る。どちらでも読めるようにする
 * （2026-12-06：並びで来ていたのに組として読み、名前と称号が空になっていた不具合を直した）
 */
export function readHmget(res: unknown, fields: string[]): (string | null)[] {
  const asText = (v: unknown): string | null => (v === null || v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v));
  if (Array.isArray(res)) return fields.map((_, i) => asText(res[i]));
  if (res && typeof res === 'object') return fields.map((f) => asText((res as Record<string, unknown>)[f]));
  return fields.map(() => null);
}

/** 管理の合言葉（Vercel の環境変数 ADMIN_TOKEN）と同じか。長さの違いで時間が変わらないように比べる */
export function isAdmin(req: Request): boolean {
  const want = process.env.ADMIN_TOKEN ?? '';
  const got = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (want.length < 20 || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
