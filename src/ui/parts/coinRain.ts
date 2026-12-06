// タイトル画面の後ろで、小さな硬貨がゆっくり降ってくる（2026-12-06：タイトルのクオリティを上げる）。
// 動きを減らす設定（prefers-reduced-motion）の端末では動かさない

import { h } from '../dom';
import { drawMoney } from '../render';

const COUNT = 14;
/** 降らせる硬貨の段（1円玉〜500円玉） */
const TIERS = [0, 1, 2, 3, 4, 5];

type Drop = { x: number; y: number; r: number; vy: number; rot: number; vr: number; tier: number };

export function coinRain(): { el: HTMLCanvasElement; dispose: () => void } {
  const el = h('canvas', { className: 'coin-rain', attrs: { 'aria-hidden': 'true' } });
  const ctx = el.getContext('2d');
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let hgt = 0;
  let dpr = 1;
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const make = (top: boolean): Drop => ({
    x: rand(0, w || 400),
    y: top ? rand(-60, -20) : rand(0, hgt || 800),
    r: rand(8, 15),
    vy: rand(18, 42),
    rot: rand(0, Math.PI * 2),
    vr: rand(-1, 1),
    tier: TIERS[Math.floor(Math.random() * TIERS.length)]!,
  });
  let drops: Drop[] = [];

  const resize = () => {
    const r = el.getBoundingClientRect();
    w = r.width;
    hgt = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = Math.round(w * dpr);
    el.height = Math.round(hgt * dpr);
    if (!drops.length) drops = Array.from({ length: COUNT }, () => make(false));
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);

  let raf = 0;
  let last = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (ctx && w) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, hgt);
      ctx.globalAlpha = 0.32;
      for (const d of drops) {
        if (!still) {
          d.y += d.vy * dt;
          d.rot += d.vr * dt;
          if (d.y - d.r > hgt) Object.assign(d, make(true));
        }
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        drawMoney(ctx, d.tier, d.r, 1, false);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    if (!still) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    el,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}
