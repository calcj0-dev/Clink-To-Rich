// タイトル画面とプレビュー画像（カード画像）の絵：お金とかぶを積み上げた山（2026-12-06：クオリティを上げた）。
// 後ろに光のすじ、下に影、まわりにキラキラ。ゲームと同じお金の描き方を使う

import { config, currency } from '../../data';
import { h } from '../dom';
import { drawMoney, drawTurnip } from '../render';

/** 山の絵の大きさ（この座標で描き、外側で縮める） */
export const PILE_W = 360;
export const PILE_H = 285;

/** [段の id, x, y, 大きさの倍率, 回転]。後ろ（先に描く）から前へ */
const PILE: [string, number, number, number, number][] = [
  // 後ろの段：束と札束
  ['y1m', 92, 168, 0.7, -0.18],
  ['y10m', 270, 170, 0.66, 0.14],
  ['y100k', 50, 206, 0.78, 0.06],
  ['y100k', 318, 210, 0.74, -0.08],
  // お札
  ['y10000', 118, 112, 0.78, -0.42],
  ['y5000', 246, 110, 0.78, 0.36],
  ['y1000', 64, 140, 0.8, -0.2],
  ['y1000', 300, 138, 0.78, 0.26],
  // 真ん中に1億円のケース
  ['y100m', 180, 150, 0.84, 0],
  // 前の段：硬貨
  ['y500', 104, 222, 0.95, 0],
  ['y500', 256, 226, 0.9, 0],
  ['y100', 176, 238, 0.95, 0],
  ['y100', 26, 238, 0.9, 0],
  ['y50', 330, 244, 1, 0],
  ['y10', 140, 252, 1, 0],
  ['y10', 222, 254, 1, 0],
  ['y5', 66, 254, 1.05, 0],
  ['y5', 292, 256, 1.05, 0],
  ['y1', 196, 262, 1.1, 0],
  ['y1', 12, 262, 1.1, 0],
];

/** 4本の光のキラキラ */
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#ffffff') {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r : r * 0.22;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(255, 200, 80, 0.9)';
  ctx.shadowBlur = r * 0.8;
  ctx.fill();
  ctx.restore();
}

/** 山を (0,0)〜(PILE_W, PILE_H) に描く。rays：後ろに光のすじを描くか */
export function drawPile(ctx: CanvasRenderingContext2D, rays = true): void {
  const cx = PILE_W / 2;
  if (rays) {
    // 後ろの光のすじ（中心から放射状、外へ行くほど透明に）
    ctx.save();
    const glow = ctx.createRadialGradient(cx, 130, 10, cx, 130, 190);
    glow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    glow.addColorStop(0.45, 'rgba(255, 214, 150, 0.45)');
    glow.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2;
      const a1 = a0 + Math.PI / 22;
      ctx.moveTo(cx, 130);
      ctx.arc(cx, 130, 200, a0, a1);
      ctx.closePath();
    }
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, 130, 120, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.restore();
  }
  // 下の影
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, 262, 170, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(154, 106, 85, 0.22)';
  ctx.fill();
  ctx.restore();

  const idx = (id: string) => currency.tiers.findIndex((t) => t.id === id);
  for (const [id, x, y, k, rot] of PILE) {
    const i = idx(id);
    if (i < 0) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    drawMoney(ctx, i, currency.tiers[i]!.radius * k);
    ctx.restore();
  }
  // てっぺんにかぶ
  ctx.save();
  ctx.translate(cx, 54);
  drawTurnip(ctx, config.stock.radius * 1.35, config.stock.color.base); // 白いかぶ（2026-12-06 オーナー指定：金だとかぶに見えない）
  ctx.restore();
  // キラキラ
  sparkle(ctx, cx + 44, 34, 9);
  sparkle(ctx, cx - 52, 66, 6);
  sparkle(ctx, 44, 92, 7);
  sparkle(ctx, 322, 76, 8);
  sparkle(ctx, 300, 196, 5);
  sparkle(ctx, 64, 186, 5);
}

export function titleArt(): HTMLCanvasElement {
  const c = h('canvas', { className: 'title-art', attrs: { 'aria-hidden': 'true' } });
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = PILE_W * dpr;
  c.height = PILE_H * dpr;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.scale(dpr, dpr);
  drawPile(ctx);
  return c;
}
