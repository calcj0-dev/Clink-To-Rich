// ランキングの決まり（ゲーム側と Vercel Functions の両方で使う）。2026-11-30 オーナー決定
// - 期間は全期間と今週（月曜0時・日本時間で入れかえ）。50位まで見せる。1つの端末で1枠（一番よい点数）
// - 名前は12文字まで（2026-12-12 に10文字から変更）。禁止の言葉・URL・「@」「#」は使えない。最初はランダムな名前（億り人候補0375 など）
// - ズル対策はしない（オーナーが管理ページで目で見て消す）。送られた値の形だけは確かめる

import { NG_WORDS } from './ngWords.js';

export const NAME_MAX = 12; // 2026-12-12 オーナー決定（前は10文字）。ランキングの1行に収まる長さ
export const TOP_N = 50;
/** 1回の合計の上限（けたが大きすぎる値ははねる。1兆円） */
export const TOTAL_MAX = 1_000_000_000_000;
const JST_MS = 9 * 60 * 60 * 1000;

export type NameError = 'empty' | 'tooLong' | 'bad';

/** 名前をそろえる：前後の空白を取り、続く空白を1つに */
export function cleanName(name: string): string {
  return name.normalize('NFKC').replace(/\s+/g, ' ').trim();
}

/** 文字の数（絵文字も1文字と数える） */
export const nameLength = (name: string): number => [...name].length;

/** 禁止の言葉などを調べるための形：半角・小文字・空白なし・かなはひらがなとカタカナの両方で */
function forCheck(name: string): string {
  return name.normalize('NFKC').toLowerCase().replace(/[\s_\-・.。、,]/g, '');
}
const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** 名前を確かめる。よければ null、だめなら理由 */
export function checkName(raw: string): NameError | null {
  const name = cleanName(raw);
  if (!name) return 'empty';
  if (nameLength(name) > NAME_MAX) return 'tooLong';
  if (/[@#＠＃<>]/.test(name) || /:\/\//.test(name)) return 'bad';
  // URL の形（example.com など）
  if (/[a-z0-9-]\.(com|net|org|jp|io|me|co|info|xyz|ly)\b/i.test(name)) return 'bad';
  const plain = forCheck(name);
  const hira = toHira(plain);
  for (const w of NG_WORDS) {
    const ng = forCheck(w);
    if (plain.includes(ng) || hira.includes(toHira(ng))) return 'bad';
  }
  return null;
}

/** 端末の記号（ランダムな英数字24けた） */
export const DEVICE_RE = /^[a-z0-9]{24}$/;
export function newDeviceId(rand: () => number = Math.random): string {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length: 24 }, () => abc[Math.floor(rand() * abc.length)]).join('');
}

/** 最初の名前の数字4けた（0000〜9999） */
export function randomNameNumber(rand: () => number = Math.random): string {
  return String(Math.floor(rand() * 10000)).padStart(4, '0');
}

/** 今週の名前（日本時間の月曜の日付「2026-11-30」）。月曜0時（日本時間）で入れかわる */
export function weekId(now: number = Date.now()): string {
  const jst = new Date(now + JST_MS);
  const day = (jst.getUTCDay() + 6) % 7; // 月曜＝0
  const monday = new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate() - day));
  return monday.toISOString().slice(0, 10);
}

export type Submission = {
  device: string;
  name: string;
  total: number;
  title: string;
};

export type SubmissionError = 'device' | 'name' | 'total' | 'title';

/** 送られた点数の形を確かめる（ズル対策ではなく、壊れた値を入れないため） */
export function checkSubmission(s: Partial<Submission>): SubmissionError | null {
  if (typeof s.device !== 'string' || !DEVICE_RE.test(s.device)) return 'device';
  if (typeof s.name !== 'string' || checkName(s.name)) return 'name';
  if (typeof s.total !== 'number' || !Number.isInteger(s.total) || s.total < 0 || s.total > TOTAL_MAX) return 'total';
  if (typeof s.title !== 'string' || !/^t_[a-z]{2,20}$/.test(s.title)) return 'title';
  return null;
}

export type Row = { rank: number; name: string; total: number; title: string; me: boolean };
export type Board = { period: 'all' | 'week'; week: string; rows: Row[]; me: { rank: number; total: number } | null };
