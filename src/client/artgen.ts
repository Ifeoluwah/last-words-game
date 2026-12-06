import * as Phaser from 'phaser';
import { FX, PALETTE as PAL, rgba } from '../shared/theme.ts';
import { makeTexture } from './artUtil.ts';
import { SPRITE } from './assets.ts';

const TAU = Math.PI * 2;

/** Hex grid tile: pointy-topped hexes of radius 52, seamless when repeated. */
const HEX_R = 52;
const HEX_W = 90;
const HEX_H = 156;

const hexPath = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r = HEX_R): void => {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
};

/** Generate every texture once. All art is drawn in code; export it to PNG with tools/export-art.mjs. */
export const buildTextures = (scene: Phaser.Scene): void => {
  // A soft disc, brighter in the middle so tinted snakes look rounded.
  makeTexture(scene, 'seg', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(15, 14, 1, 16, 16, 16);
    g.addColorStop(0, rgba('white', 1));
    g.addColorStop(0.75, rgba('white', 0.9));
    g.addColorStop(1, rgba('white', 0.78));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(16, 16, 15, 0, TAU);
    ctx.fill();
  });

  // Eyes facing right (+x). Not tinted in game.
  makeTexture(scene, 'eyes', 32, 32, (ctx) => {
    for (const y of [10, 22]) {
      ctx.fillStyle = PAL.white;
      ctx.beginPath();
      ctx.arc(21, y, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PAL.ink;
      ctx.beginPath();
      ctx.arc(23, y, 2.6, 0, TAU);
      ctx.fill();
    }
  });

  makeTexture(scene, 'glow', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, rgba('white', 1));
    g.addColorStop(0.35, rgba('white', 0.35));
    g.addColorStop(1, rgba('white', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  makeTexture(scene, 'orb', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, rgba('white', 1));
    g.addColorStop(0.3, rgba('white', 0.9));
    g.addColorStop(0.55, rgba('white', 0.35));
    g.addColorStop(1, rgba('white', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });

  // Ultra-fine hex grid: hairlines, about 4% white (FX.grid in theme.ts). The brighter lines near snakes are drawn live (gridLight.ts).
  const gw = HEX_W * FX.grid.detail;
  const gh = HEX_H * FX.grid.detail;
  makeTexture(scene, 'hex', gw, gh, (ctx, w, h) => {
    ctx.fillStyle = PAL.arena;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = rgba('snow', FX.grid.alpha);
    ctx.lineWidth = FX.grid.lineWidth * FX.grid.detail;
    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]] as const) {
      hexPath(ctx, cx, cy, HEX_R * FX.grid.detail);
      ctx.stroke();
    }
  });
  // A flat soft-edged disc: overlapping ones read as one smooth ribbon (the 'seg' disc has a highlight, so it reads as beads).
  makeTexture(scene, 'ribbon', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 11, 16, 16, 16);
    g.addColorStop(0, rgba('white', 1));
    g.addColorStop(1, rgba('white', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(16, 16, 16, 0, TAU);
    ctx.fill();
  });
  // The team mark on a name: a plain triangle pointing up (tinted in the team colour, flipped for Downvote).
  makeTexture(scene, 'mark', 16, 16, (ctx) => {
    ctx.fillStyle = PAL.white;
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(15, 14);
    ctx.lineTo(1, 14);
    ctx.closePath();
    ctx.fill();
  });
  makeTexture(scene, 'spark', 4, 4, (ctx) => {
    ctx.fillStyle = PAL.white;
    ctx.fillRect(0, 0, 4, 4);
  });

  // The Phase Shield pickup: a cyan hexagon ring with a bright white core and a soft glowing fill, shiny and crisp.
  // The only hexagon shape in the game. The rotating glint and pulsing halo are drawn live (shieldView.ts).
  makeTexture(scene, 'shield', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, rgba('phase', 0.65));
    g.addColorStop(1, rgba('phase', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    hexPath(ctx, 32, 32, 22);
    ctx.strokeStyle = PAL.phase;
    ctx.lineWidth = 4;
    ctx.stroke();
    hexPath(ctx, 32, 32, 22);
    ctx.fillStyle = rgba('white', 0.3);
    ctx.fill();
    // A bright near-white core so it reads as shiny, not just a cyan outline.
    const core = ctx.createRadialGradient(32, 32, 0, 32, 32, 11);
    core.addColorStop(0, rgba('white', 0.95));
    core.addColorStop(1, rgba('white', 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(32, 32, 11, 0, TAU);
    ctx.fill();
  });

  // A Neon Firefly: a four-point sparkle (not a disc), so it never reads as a round orb at a glance.
  makeTexture(scene, 'firefly', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, rgba('firefly', 0.5));
    g.addColorStop(1, rgba('firefly', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = PAL.white;
    ctx.beginPath();
    ctx.moveTo(16, 2);
    ctx.lineTo(19, 13);
    ctx.lineTo(30, 16);
    ctx.lineTo(19, 19);
    ctx.lineTo(16, 30);
    ctx.lineTo(13, 19);
    ctx.lineTo(2, 16);
    ctx.lineTo(13, 13);
    ctx.closePath();
    ctx.fill();
  });

  makeTexture(scene, 'crown', 24, 16, (ctx) => {
    ctx.fillStyle = PAL.gold;
    ctx.beginPath();
    ctx.moveTo(2, 14);
    ctx.lineTo(2, 4);
    ctx.lineTo(7, 9);
    ctx.lineTo(12, 1);
    ctx.lineTo(17, 9);
    ctx.lineTo(22, 4);
    ctx.lineTo(22, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.amber;
    ctx.fillRect(2, 11, 20, 3);
  });
};

/** Dev tool: every manifest sprite as a PNG data URL, keyed by sprite key. */
export const exportSprites = (scene: Phaser.Scene): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const key of Object.keys(SPRITE)) {
    const src = scene.textures.get(key).getSourceImage();
    if (src instanceof HTMLCanvasElement) out[key] = src.toDataURL('image/png');
  }
  return out;
};
