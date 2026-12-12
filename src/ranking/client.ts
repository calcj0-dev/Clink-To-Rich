// ランキング（ゲーム側。2026-11-30 オーナー決定）：端末の記号と名前を端末に覚え、Vercel Functions（/api）と話す

import { checkName, cleanName, DEVICE_RE, newDeviceId, randomNameNumber, type Board, type NameError } from '../../shared/ranking';
import { t } from '../i18n';
import { load, save } from '../storage';

/** 端末の記号（初めて使うときにランダムに作って覚える） */
export function deviceId(): string {
  const v = load('device', '');
  if (DEVICE_RE.test(v)) return v;
  const id = newDeviceId();
  save('device', id);
  return id;
}

/** ランキングの名前（初めては「億り人候補0375」のようなランダムな名前。2026-11-30 オーナー決定：案C） */
export function playerName(): string {
  const v = load('name', '');
  if (v && !checkName(v)) return v;
  const name = t('name.defaultName', { n: randomNameNumber() });
  save('name', name);
  return name;
}

/** 名前を変える。よければ端末に覚え、もうランキングに載っていればそちらも変える */
export async function changeName(raw: string): Promise<NameError | null> {
  const err = checkName(raw);
  if (err) return err;
  const name = cleanName(raw);
  save('name', name);
  try {
    await post('/api/name', { device: deviceId(), name });
  } catch {
    // 送れなくても、次に載せるときに新しい名前になる
  }
  return null;
}

export type ApiError = 'not_ready' | 'network' | 'server' | 'bad';

const TIMEOUT_MS = 8000;

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: ctl.signal });
  } catch {
    throw 'network' satisfies ApiError;
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 503) throw 'not_ready' satisfies ApiError;
  if (res.status === 400) throw 'bad' satisfies ApiError;
  if (!res.ok) throw 'server' satisfies ApiError;
  return (await res.json()) as T;
}

const post = <T>(url: string, body: unknown) =>
  call<T>(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export function fetchBoard(period: 'all' | 'week'): Promise<Board> {
  // 開発用：?mockrank=1 で見本のランキングを出す（見た目の確認用。公開版では無視する）
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('mockrank')) return Promise.resolve(mockBoard(period));
  return call<Board>(`/api/ranking?period=${period}&device=${deviceId()}`);
}

export type SubmitResult = { all: { rank: number; total: number }; week: { rank: number; total: number }; best: boolean };

export function submitScore(total: number, title: string): Promise<SubmitResult> {
  return post<SubmitResult>('/api/score', { device: deviceId(), name: playerName(), total: Math.floor(total), title });
}

/** 開発用の見本のランキング（一番長い名前や大きな点数で、表示が崩れないか見るため） */
function mockBoard(period: 'all' | 'week'): Board {
  const names = ['あいうえおかきくけこさし', 'ABCDEFGHIJKL', '億り人候補0375', 'WWWWWWWWWWWW', '名前', '一二三四五六七八九十一二'];
  const rows = Array.from({ length: 12 }, (_, i) => ({
    rank: i + 1,
    name: names[i % names.length]!,
    total: Math.round(9_876_543_210 / (i + 1)),
    title: '',
    me: i === 4,
  }));
  return { period, week: '2026-12-07', rows, me: { rank: 5, total: rows[4]!.total } };
}
