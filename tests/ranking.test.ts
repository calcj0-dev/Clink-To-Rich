// ランキング（2026-11-30 オーナー決定）：名前の決まり・週の区切り・1端末1枠・順位・名前の変更・管理（一覧と消す）・合言葉
import { describe, expect, it, vi } from 'vitest';
import { adminDelete, adminList, board, rename, submit, type Store } from '../api/_lib/board';
import { isAdmin, readHmget } from '../api/_lib/store';
import { checkName, checkSubmission, newDeviceId, randomNameNumber, weekId } from '../shared/ranking';

/** メモリの中だけで動く、データの置き場の代わり */
function memStore(): Store & { keys: () => string[] } {
  const z = new Map<string, Map<string, number>>();
  const hs = new Map<string, Map<string, string>>();
  const zk = (k: string) => (z.has(k) ? z.get(k)! : z.set(k, new Map()).get(k)!);
  const hk = (k: string) => (hs.has(k) ? hs.get(k)! : hs.set(k, new Map()).get(k)!);
  const sorted = (k: string) => [...zk(k).entries()].sort((a, b) => b[1] - a[1]);
  return {
    keys: () => [...z.keys(), ...hs.keys()],
    async zscore(k, m) {
      return zk(k).get(m) ?? null;
    },
    async zaddGt(k, s, m) {
      const cur = zk(k).get(m);
      if (cur === undefined || s > cur) zk(k).set(m, s);
    },
    async zrevTop(k, n) {
      return sorted(k)
        .slice(0, n)
        .map(([member, score]) => ({ member, score }));
    },
    async zrevrank(k, m) {
      const i = sorted(k).findIndex(([x]) => x === m);
      return i < 0 ? null : i;
    },
    async zrem(k, m) {
      zk(k).delete(m);
    },
    async hset(k, f, v) {
      hk(k).set(f, v);
    },
    async hmget(k, fs) {
      return fs.map((f) => hk(k).get(f) ?? null);
    },
    async hdel(k, f) {
      hk(k).delete(f);
    },
    async expire() {},
  };
}

const dev = (c: string) => c.repeat(24).slice(0, 24);
const MON = Date.UTC(2026, 10, 30, 3, 0); // 2026-11-30（月）12:00 日本時間
const DAY = 24 * 60 * 60 * 1000;

describe('名前の決まり', () => {
  it.each([
    ['億り人候補0375', null],
    ['  かぶ  好き ', null],
    ['ＡＢＣ123', null],
    ['カスタード', null],
    ['wwwww', null],
    ['', 'empty'],
    ['   ', 'empty'],
    ['123456789012', null],
    ['1234567890123', 'tooLong'],
    ['億り人候補になりたい人です', 'tooLong'],
    ['１２３４５６７８９０', null],
    ['@shooo', 'bad'],
    ['#億までチャリン', 'bad'],
    ['見てね x.com', 'bad'],
    ['https://x', 'bad'],
    ['死ね', 'bad'],
    ['ちんこ', 'bad'],
    ['チンコ', 'bad'],
    ['F U C K', 'bad'],
  ])('「%s」→ %s', (name, want) => {
    expect(checkName(name)).toBe(want);
  });

  it('最初の名前の数字は4けた、端末の記号は英数字24けた', () => {
    expect(randomNameNumber(() => 0.0375)).toBe('0375');
    expect(randomNameNumber(() => 0.99999)).toBe('9999');
    expect(newDeviceId()).toMatch(/^[a-z0-9]{24}$/);
  });
});

describe('週の区切り（月曜0時・日本時間）', () => {
  it('月曜0時ちょうどから新しい週', () => {
    const mon0 = Date.UTC(2026, 10, 29, 15, 0); // 11/30（月）0:00 日本時間
    expect(weekId(mon0)).toBe('2026-11-30');
    expect(weekId(mon0 - 1)).toBe('2026-11-23'); // 日曜 23:59:59.999
    expect(weekId(mon0 + 6 * DAY + 23 * 3600 * 1000)).toBe('2026-11-30'); // 日曜 23:00
  });
});

describe('送られる点数の形', () => {
  const ok = { device: dev('a'), name: 'たろう', total: 1234567, title: 't_rich' };
  it('よい形なら通る', () => expect(checkSubmission(ok)).toBeNull());
  it.each([
    [{ ...ok, device: 'short' }, 'device'],
    [{ ...ok, name: '@x' }, 'name'],
    [{ ...ok, total: -1 }, 'total'],
    [{ ...ok, total: 1.5 }, 'total'],
    [{ ...ok, total: 2e12 }, 'total'],
    [{ ...ok, title: '<script>' }, 'title'],
  ])('おかしな形ははねる %#', (s, want) => expect(checkSubmission(s)).toBe(want));
});

describe('ランキング', () => {
  it('高い順に並び、1つの端末は1枠（一番よい点数だけ残る）', async () => {
    const st = memStore();
    await submit(st, { device: dev('a'), name: 'A', total: 100, title: 't_rookie' }, MON);
    await submit(st, { device: dev('b'), name: 'B', total: 300, title: 't_rookie' }, MON);
    const r = await submit(st, { device: dev('a'), name: 'A2', total: 50, title: 't_rookie' }, MON);
    expect('error' in r).toBe(false);
    if ('error' in r) return;
    expect(r.best).toBe(false);
    expect(r.all).toEqual({ rank: 2, total: 100 }); // 前の記録（100）のまま
    const b = await board(st, 'all', dev('a'), MON);
    expect(b.rows.map((x) => [x.rank, x.name, x.total, x.me])).toEqual([
      [1, 'B', 300, false],
      [2, 'A2', 100, true], // 名前はいつも新しく
    ]);
    expect(b.me).toEqual({ rank: 2, total: 100 });
  });

  it('今週は月曜で入れかわる。全期間は残る', async () => {
    const st = memStore();
    await submit(st, { device: dev('a'), name: 'A', total: 900, title: 't_rich' }, MON - DAY);
    await submit(st, { device: dev('b'), name: 'B', total: 100, title: 't_rookie' }, MON);
    const all = await board(st, 'all', null, MON);
    const week = await board(st, 'week', null, MON);
    expect(all.rows.map((x) => x.name)).toEqual(['A', 'B']);
    expect(week.rows.map((x) => x.name)).toEqual(['B']);
    expect(week.week).toBe('2026-11-30');
  });

  it('50位まで返す。51位以下でも自分の順位は分かる', async () => {
    const st = memStore();
    for (let i = 0; i < 60; i++) await submit(st, { device: newDeviceId(), name: `P${i}`, total: 1000 + i, title: 't_rookie' }, MON);
    const me = dev('z');
    await submit(st, { device: me, name: 'ME', total: 1, title: 't_rookie' }, MON);
    const b = await board(st, 'all', me, MON);
    expect(b.rows).toHaveLength(50);
    expect(b.rows[0]!.total).toBe(1059);
    expect(b.me).toEqual({ rank: 61, total: 1 });
  });

  it('おかしな形の点数は載せない', async () => {
    const st = memStore();
    expect(await submit(st, { device: dev('a'), name: 'http://x', total: 1, title: 't_rich' }, MON)).toEqual({ error: 'name' });
    expect((await board(st, 'all', null, MON)).rows).toEqual([]);
  });

  it('名前の変更：載っている端末だけ変わる。禁止の名前は変えない', async () => {
    const st = memStore();
    await submit(st, { device: dev('a'), name: 'A', total: 100, title: 't_rookie' }, MON);
    expect(await rename(st, dev('a'), '新しい名前')).toEqual({ ok: true });
    expect(await rename(st, dev('a'), '死ね')).toEqual({ error: 'name' });
    expect(await rename(st, dev('b'), 'まだ載っていない')).toEqual({ ok: true });
    const b = await board(st, 'all', null, MON);
    expect(b.rows.map((x) => x.name)).toEqual(['新しい名前']);
  });

  it('管理：一覧に端末の記号と日時が出る。消すと全期間・今週・先週から消える', async () => {
    const st = memStore();
    await submit(st, { device: dev('a'), name: 'A', total: 100, title: 't_rookie' }, MON - 2 * DAY); // 先週
    await submit(st, { device: dev('a'), name: 'A', total: 200, title: 't_rookie' }, MON); // 今週
    await submit(st, { device: dev('b'), name: 'B', total: 50, title: 't_rookie' }, MON);
    const list = await adminList(st, 'all', MON);
    expect(list.map((x) => [x.device, x.total])).toEqual([
      [dev('a'), 200],
      [dev('b'), 50],
    ]);
    expect(list[0]!.at).toBe(MON);
    await adminDelete(st, dev('a'), MON);
    expect((await board(st, 'all', null, MON)).rows.map((x) => x.name)).toEqual(['B']);
    expect((await board(st, 'week', null, MON)).rows.map((x) => x.name)).toEqual(['B']);
    expect((await board(st, 'week', null, MON - 2 * DAY)).rows).toEqual([]);
  });
});

describe('データの置き場の答えの読み方（HMGET）', () => {
  const fields = ['aaa', 'bbb', 'ccc'];
  it('並び（文字のまま受け取る設定。本番はこちら）', () => {
    expect(readHmget(['たろう', null, '1234'], fields)).toEqual(['たろう', null, '1234']);
  });
  it('組（読みかえる設定）', () => {
    expect(readHmget({ aaa: 'たろう', bbb: null, ccc: 1234 }, fields)).toEqual(['たろう', null, '1234']);
  });
  it('JSON の中身（称号と日時）も文字で返す', () => {
    expect(readHmget([{ title: 't_rich', at: 1 }], ['aaa'])).toEqual(['{"title":"t_rich","at":1}']);
  });
  it('空の答え', () => {
    expect(readHmget(null, fields)).toEqual([null, null, null]);
  });
});

describe('管理の合言葉', () => {
  const req = (auth?: string) => new Request('https://x/api/admin', { headers: auth ? { authorization: auth } : {} });
  it('ADMIN_TOKEN と同じときだけ通る', () => {
    vi.stubEnv('ADMIN_TOKEN', 'abcdefghijklmnopqrstuvwxyz012345');
    expect(isAdmin(req('Bearer abcdefghijklmnopqrstuvwxyz012345'))).toBe(true);
    expect(isAdmin(req('Bearer abcdefghijklmnopqrstuvwxyz012346'))).toBe(false);
    expect(isAdmin(req('Bearer short'))).toBe(false);
    expect(isAdmin(req())).toBe(false);
    vi.unstubAllEnvs();
  });
  it('ADMIN_TOKEN がない・短いときは、だれも通さない', () => {
    vi.stubEnv('ADMIN_TOKEN', '');
    expect(isAdmin(req('Bearer '))).toBe(false);
    vi.stubEnv('ADMIN_TOKEN', 'short');
    expect(isAdmin(req('Bearer short'))).toBe(false);
    vi.unstubAllEnvs();
  });
});
