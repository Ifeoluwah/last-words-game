import * as Phaser from 'phaser';
import { PALETTE as PAL, rgba } from '../shared/theme.ts';
import { makeTexture, rects } from './artUtil.ts';

const TAU = Math.PI * 2;

/** Seamless hill line: only whole-number multiples of the tile's base frequency. */
const hillY = (x: number, w: number, base: number, amp: number, seed: number): number =>
  base +
  Math.sin((x / w) * TAU * 2 + seed) * amp +
  Math.sin((x / w) * TAU * 5 + seed * 2) * amp * 0.4;

const drawHills = (ctx: CanvasRenderingContext2D, w: number, h: number, color: string, amp: number, seed: number): void => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 2) ctx.lineTo(x, hillY(x, w, h * 0.55, amp, seed));
  ctx.lineTo(w, h);
  ctx.fill();
};

const pine = (ctx: CanvasRenderingContext2D, x: number, base: number, size: number, color: string): void => {
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const y = base - size + i * (size / 3);
    const half = size * 0.22 + i * (size * 0.12);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - half, y + size * 0.4);
    ctx.lineTo(x + half, y + size * 0.4);
    ctx.fill();
  }
  ctx.fillRect(x - 1, base - size * 0.1, 2, size * 0.14);
};

/** Moon, hill silhouettes with a church and pines, fog, fireflies, halo and horns. */
export const buildScenery = (scene: Phaser.Scene): void => {
  makeTexture(scene, 'moon', 64, 64, (ctx) => {
    ctx.fillStyle = PAL.white;
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PAL.lavender;
    for (const [x, y, r] of [[22, 24, 5], [40, 38, 7], [28, 44, 3]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  });

  makeTexture(scene, 'hillsFar', 480, 120, (ctx, w, h) => {
    drawHills(ctx, w, h, PAL.plum, 14, 0.4);
    // A little church on the far hill.
    ctx.fillStyle = PAL.plum;
    const cx = 330;
    const cy = hillY(cx, w, h * 0.55, 14, 0.4);
    ctx.fillRect(cx - 14, cy - 22, 28, 24);
    ctx.fillRect(cx - 5, cy - 44, 10, 24);
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 44);
    ctx.lineTo(cx, cy - 62);
    ctx.lineTo(cx + 7, cy - 44);
    ctx.fill();
    rects(ctx, PAL.candle, [[cx - 2, cy - 14, 4, 6], [cx - 9, cy - 14, 3, 5], [cx + 6, cy - 14, 3, 5]]);
  });

  makeTexture(scene, 'hillsNear', 480, 100, (ctx, w, h) => {
    drawHills(ctx, w, h, PAL.deep, 10, 2.1);
    for (const x of [40, 74, 190, 224, 400]) pine(ctx, x, hillY(x, w, h * 0.55, 10, 2.1) + 4, 34 + (x % 7), PAL.deep);
  });

  makeTexture(scene, 'fog', 256, 64, (ctx, w, h) => {
    for (const [x, y, rx, a] of [[40, 38, 70, 0.5], [150, 30, 90, 0.4], [230, 40, 60, 0.45]] as const) {
      for (const dx of [-w, 0, w]) {
        const g = ctx.createRadialGradient(x + dx, y, 2, x + dx, y, rx);
        g.addColorStop(0, rgba('lavender', a));
        g.addColorStop(1, rgba('lavender', 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    }
  });

  makeTexture(scene, 'firefly', 10, 10, (ctx) => {
    const g = ctx.createRadialGradient(5, 5, 0, 5, 5, 5);
    g.addColorStop(0, rgba('candle', 1));
    g.addColorStop(0.4, rgba('candle', 0.6));
    g.addColorStop(1, rgba('candle', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 10, 10);
  });

  makeTexture(scene, 'halo', 14, 6, (ctx) => {
    ctx.strokeStyle = PAL.candle;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(7, 3, 5, 2, 0, 0, TAU);
    ctx.stroke();
  });

  makeTexture(scene, 'horns', 14, 7, (ctx) => {
    ctx.fillStyle = PAL.blood;
    ctx.beginPath();
    ctx.moveTo(1, 7);
    ctx.lineTo(2, 0);
    ctx.lineTo(6, 7);
    ctx.moveTo(13, 7);
    ctx.lineTo(12, 0);
    ctx.lineTo(8, 7);
    ctx.fill();
  });

  // The Reaper's fog: a wavy, glowing top edge over a solid body. Tiles horizontally.
  makeTexture(scene, 'fogWall', 256, 128, (ctx, w, h) => {
    const edge = (x: number): number => 52 + Math.sin((x / w) * TAU * 2) * 9 + Math.sin((x / w) * TAU * 5) * 4;
    for (let x = 0; x < w; x += 16) {
      const g = ctx.createRadialGradient(x + 8, edge(x), 0, x + 8, edge(x), 34);
      g.addColorStop(0, rgba('lavender', 0.28));
      g.addColorStop(1, rgba('lavender', 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - 26, edge(x) - 34, 68, 68);
    }
    ctx.fillStyle = rgba('night', 0.97);
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 2) ctx.lineTo(x, edge(x));
    ctx.lineTo(w, h);
    ctx.fill();
    ctx.strokeStyle = rgba('mint', 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, edge(0));
    for (let x = 2; x <= w; x += 2) ctx.lineTo(x, edge(x));
    ctx.stroke();
  });
};