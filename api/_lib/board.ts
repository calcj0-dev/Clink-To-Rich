// ランキングの本体（2026-11-30 オーナー決定）。データの置き場（Upstash Redis）には store を通して話す。
// テストでは store を、メモリの中だけで動く代わりのものにする。
//
// 置き方（1回見るのに 5 コマンドほど。Upstash の無料の範囲＝月50万コマンド）
//   ctr:rank:all            点数の高い順（端末の記号 → 一番よい合計）
//   ctr:rank:w:<週>         今週の点数の高い順（3週間で消える）
//   ctr:info:all / ctr:info:w:<週>   端末の記号 → {"title","at"}（その点数のときの称号と日時）
//   ctr:names               端末の記号 → 名前

import { checkName, checkSubmission, cleanName, TOP_N, weekId, type Board, type Row, type Submission } from '../../shared/ranking.js';

export interface Store {
  zscore(key: string, member: string): Promise<number | null>;
  /** 今より大きいときだけ入れる */
  zaddGt(key: string, score: number, member: string): Promise<void>;
  /** 点数の高い順に n 個 */
  zrevTop(key: string, n: number): Promise<{ member: string; score: number }[]>;
  /** 高い順で何番目か（0 から）。いなければ null */
  zrevrank(key: string, member: string): Promise<number | null>;
  zrem(key: string, member: string): Promise<void>;
  hset(key: string, field: string, value: string): Promise<void>;
  hmget(key: string, fields: string[]): Promise<(string | null)[]>;
  hdel(key: string, field: string): Promise<void>;
  expire(key: string, seconds: number): Promise<void>;
}

const P = 'ctr:';
const K = {
  rankAll: `${P}rank:all`,
  rankWeek: (w: string) => `${P}rank:w:${w}`,
  infoAll: `${P}info:all`,
  infoWeek: (w: string) => `${P}info:w:${w}`,
  names: `${P}names`,
};
/** 今週の記録は3週間で消す */
const WEEK_TTL = 21 * 24 * 60 * 60;

type Info = { title: string; at: number };
const parseInfo = (s: string | null): Info | null => {
  if (!s) return null;
  try {
    return JSON.parse(s) as Info;
  } catch {
    return null;
  }
};

export type SubmitResult = { all: { rank: number; total: number }; week: { rank: number; total: number }; best: boolean };

/** 点数を載せる。前の記録より高いときだけ点数を入れかえる（1端末1枠）。名前はいつも新しくする */
export async function submit(store: Store, raw: Partial<Submission>, now = Date.now()): Promise<SubmitResult | { error: string }> {
  const err = checkSubmission(raw);
  if (err) return { error: err };
  const s = raw as Submission;
  const w = weekId(now);
  const info = JSON.stringify({ title: s.title, at: now } satisfies Info);
  await store.hset(K.names, s.device, cleanName(s.name));

  const before = await store.zscore(K.rankAll, s.device);
  const best = before === null || s.total > before;
  if (best) {
    await store.zaddGt(K.rankAll, s.total, s.device);
    await store.hset(K.infoAll, s.device, info);
  }
  const beforeW = await store.zscore(K.rankWeek(w), s.device);
  if (beforeW === null || s.total > beforeW) {
    await store.zaddGt(K.rankWeek(w), s.total, s.device);
    await store.hset(K.infoWeek(w), s.device, info);
    await store.expire(K.rankWeek(w), WEEK_TTL);
    await store.expire(K.infoWeek(w), WEEK_TTL);
  }
  const [ra, rw, ta, tw] = await Promise.all([
    store.zrevrank(K.rankAll, s.device),
    store.zrevrank(K.rankWeek(w), s.device),
    store.zscore(K.rankAll, s.device),
    store.zscore(K.rankWeek(w), s.device),
  ]);
  return { all: { rank: (ra ?? 0) + 1, total: ta ?? s.total }, week: { rank: (rw ?? 0) + 1, total: tw ?? s.total }, best };
}

/** ランキングを返す（50位まで）。device を渡すと、その端末の行に印を付け、順位も返す */
export async function board(store: Store, period: 'all' | 'week', device: string | null, now = Date.now()): Promise<Board> {
  const w = weekId(now);
  const rankKey = period === 'all' ? K.rankAll : K.rankWeek(w);
  const infoKey = period === 'all' ? K.infoAll : K.infoWeek(w);
  const top = await store.zrevTop(rankKey, TOP_N);
  const ids = top.map((t) => t.member);
  const [names, infos] = ids.length ? await Promise.all([store.hmget(K.names, ids), store.hmget(infoKey, ids)]) : [[], []];
  const rows: Row[] = top.map((t, i) => ({
    rank: i + 1,
    name: names[i] ?? '',
    total: t.score,
    title: parseInfo(infos[i] ?? null)?.title ?? '',
    me: t.member === device,
  }));
  let me: Board['me'] = null;
  if (device) {
    const [r, sc] = await Promise.all([store.zrevrank(rankKey, device), store.zscore(rankKey, device)]);
    if (r !== null && sc !== null) me = { rank: r + 1, total: sc };
  }
  return { period, week: w, rows, me };
}

/** 名前を変える（もう載っている端末だけ。まだなら何もしない） */
export async function rename(store: Store, device: string, name: string): Promise<{ ok: true } | { error: string }> {
  if (checkName(name)) return { error: 'name' };
  if ((await store.zscore(K.rankAll, device)) === null) return { ok: true };
  await store.hset(K.names, device, cleanName(name));
  return { ok: true };
}

export type AdminRow = Row & { device: string; at: number };

/** 管理ページ用：載っている記録の一覧（全期間・今週、500件まで） */
export async function adminList(store: Store, period: 'all' | 'week', now = Date.now()): Promise<AdminRow[]> {
  const w = weekId(now);
  const top = await store.zrevTop(period === 'all' ? K.rankAll : K.rankWeek(w), 500);
  const ids = top.map((t) => t.member);
  if (!ids.length) return [];
  const [names, infos] = await Promise.all([store.hmget(K.names, ids), store.hmget(period === 'all' ? K.infoAll : K.infoWeek(w), ids)]);
  return top.map((t, i) => {
    const info = parseInfo(infos[i] ?? null);
    return { rank: i + 1, device: t.member, name: names[i] ?? '', total: t.score, title: info?.title ?? '', at: info?.at ?? 0, me: false };
  });
}

/** 管理ページ用：その端末の記録を、全期間・今週・先週から消す */
export async function adminDelete(store: Store, device: string, now = Date.now()): Promise<void> {
  const weeks = [weekId(now), weekId(now - 7 * 24 * 60 * 60 * 1000)];
  await store.zrem(K.rankAll, device);
  await store.hdel(K.infoAll, device);
  for (const w of weeks) {
    await store.zrem(K.rankWeek(w), device);
    await store.hdel(K.infoWeek(w), device);
  }
}
