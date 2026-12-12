// 開発用（公開版では使わない）：見本のランキング。一番長い名前（12文字）や大きな点数で、表示が崩れないか見るため。
// 日本語の名前を含むので src/ ではなくここに置く（src/ に日本語を直接書かない決まり T-08）

import type { Board } from './ranking.js';

/** 開発用の見本のランキング（一番長い名前や大きな点数で、表示が崩れないか見るため） */
export function mockBoard(period: 'all' | 'week'): Board {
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
