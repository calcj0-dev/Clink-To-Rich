// 開発用（公開版には入らない）：画像を確かめる・作るためのページ
//   ?screen=image … 自動で遊ばせた1回の結果画像
//   ?screen=og    … URL を貼ったときのカード画像（1200×630）。これを撮って public/og-default.png にする

import { config, currency } from '../data';
import { createGame } from '../core/game';
import { setLastResult } from '../game/lastResult';
import { t } from '../i18n';
import { drawResultImage, IMAGE_H, IMAGE_W } from '../share/resultImage';
import { drawMoney, drawTurnip, snapshotBox } from '../ui/render';
import { drawPile, PILE_W } from '../ui/parts/titleArt';

function fullCanvas(): HTMLCanvasElement {
  document.body.style.margin = '0';
  document.body.style.background = '#fff';
  const app = document.querySelector('#app');
  if (app) (app as HTMLElement).style.display = 'none';
  const c = document.createElement('canvas');
  c.style.display = 'block';
  c.style.width = `${IMAGE_W}px`;
  c.style.height = `${IMAGE_H}px`;
  document.body.append(c);
  return c;
}

export function previewResultImage(seed: number, drops: number, buyEvery: number): void {
  const g = createGame(config, currency, seed);
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < drops && !g.over; i++) {
    g.drop(30 + rnd() * (config.box.width - 60));
    if (buyEvery > 0 && i % buyEvery === 0) g.buy();
    g.update(700);
  }
  const r = { ...g.result(), box: snapshotBox(g), newBest: false, best: g.total() };
  setLastResult(r);
  drawResultImage(fullCanvas(), r);
}

/** 縁取りと影つきの文字（ロゴ用） */
function logoText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string, shadow: string, stroke = size * 0.2) {
  const font = 'system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif';
  ctx.font = `900 ${size}px ${font}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  // 下に落ちる影（濃い色の縁取りごと）
  ctx.lineWidth = stroke;
  ctx.strokeStyle = shadow;
  ctx.strokeText(text, x, y + size * 0.08);
  ctx.fillStyle = shadow;
  ctx.fillText(text, x, y + size * 0.08);
  // 白い縁取りと本体
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  return ctx.measureText(text).width;
}

/** URL を貼ったときのカード画像（2026-12-06：クオリティを上げた。左に大きなロゴ、右にお金の山） */
export function previewOg(): void {
  const c = fullCanvas();
  c.width = IMAGE_W;
  c.height = IMAGE_H;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const bg = ctx.createLinearGradient(0, 0, 0, IMAGE_H);
  bg.addColorStop(0, '#fff3e6');
  bg.addColorStop(1, '#ffd9c4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, IMAGE_W, IMAGE_H);

  // 右：お金の山（光のすじ・影・キラキラつき）
  ctx.save();
  const k = 1.85;
  ctx.translate(IMAGE_W - PILE_W * k + 34, 70);
  ctx.scale(k, k);
  drawPile(ctx);
  ctx.restore();

  // 左：ロゴ（日本語の名前を「億」「まで」「チャリン」に分けて2行で）
  const chars = [...t('meta.name')];
  ctx.save();
  ctx.translate(70, 0);
  ctx.rotate(-0.04);
  const w1 = logoText(ctx, chars[0] ?? '', 0, 250, 210, '#f2b632', '#b7791a', 34);
  logoText(ctx, chars.slice(1, 3).join(''), w1 + 6, 250, 118, '#ff6a45', '#d4553a', 26);
  logoText(ctx, chars.slice(3).join(''), 8, 400, 134, '#ff6a45', '#d4553a', 28);
  ctx.restore();

  // 英語名と一言
  const font = 'system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif';
  ctx.font = `900 26px ${font}`;
  ctx.fillStyle = '#c98a6a';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const en = t('meta.nameEn').toUpperCase().split('').join(' ');
  ctx.fillText(en, 86, 462);
  const tag = t('meta.tagline');
  ctx.font = `800 26px ${font}`;
  const tw = ctx.measureText(tag).width;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.roundRect(70, 508, tw + 44, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#9a6a55';
  ctx.fillText(tag, 92, 535);
}

/** ホーム画面のアイコン（2026-12-12：SEO・見た目）。?screen=icon。512×512 で描き、撮る大きさで縮める */
export function previewIcon(): void {
  const c = fullCanvas();
  const S = 512;
  c.width = S;
  c.height = S;
  c.style.width = `${S}px`;
  c.style.height = `${S}px`;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const bg = ctx.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#ffb08a');
  bg.addColorStop(1, '#ff6a45');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);
  // 真ん中の光
  const glow = ctx.createRadialGradient(S / 2, S * 0.5, 10, S / 2, S * 0.5, S * 0.55);
  glow.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
  glow.addColorStop(1, 'rgba(255, 244, 214, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, S, S);
  // 1億円のケースと白いかぶ（アイコンの真ん中の安全な範囲に収める）
  const top = currency.tiers.length - 1;
  ctx.save();
  ctx.translate(S / 2, S * 0.6);
  drawMoney(ctx, top, 150);
  ctx.restore();
  ctx.save();
  ctx.translate(S / 2, S * 0.27);
  drawTurnip(ctx, 78, config.stock.color.base);
  ctx.restore();
}
