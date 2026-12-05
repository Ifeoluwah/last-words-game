import * as Phaser from 'phaser';
import { PALETTE as PAL, rgba } from '../shared/theme.ts';
import { CAUSES } from '../shared/types.ts';
import { SPRITE, stoneFor } from './assets.ts';
import { makeTexture, rects } from './artUtil.ts';
import type { Draw } from './artUtil.ts';
import { buildScenery } from './artScenery.ts';
import type { Cause } from '../shared/types.ts';

const SPRITE_COLORS: Record<string, string> = {
  k: PAL.ink,
  w: PAL.white,
  t: PAL.teal,
  p: PAL.purple,
};

const PLAYER = [
  '....kkkk....',
  '..kkwwwwkk..',
  '.kwwwwwwwwk.',
  '.kwwkwwkwwk.',
  '.kwwkwwkwwk.',
  '.kwwwwwwwwk.',
  '.kwtwwwwtwk.',
  '.kwwwkkwwwk.',
  '.kwwwwwwwwk.',
  '.kwwwwwwwwk.',
  '.kwwwwwwwwk.',
  '.kwwwwwwwwk.',
  '.kwwwwwwwwk.',
  '.kwwkwwkwwk.',
  '.kwk.kk.kwk.',
  '..k..kk..k..',
];

/** Draw a string-art sprite. With glowEdge, dark outline pixels on the silhouette edge become bright mint. */
const drawSprite = (ctx: CanvasRenderingContext2D, rows: readonly string[], glowEdge = false): void => {
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      let c = SPRITE_COLORS[ch];
      if (!c) return;
      if (glowEdge && ch === 'k') {
        const open = (dx: number, dy: number): boolean => (rows[y + dy]?.[x + dx] ?? '.') === '.';
        if (open(1, 0) || open(-1, 0) || open(0, 1) || open(0, -1)) c = PAL.mint;
      }
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    });
  });
};

const archBody = (ctx: CanvasRenderingContext2D, fill: string, edge: string): void => {
  const rows: [number, number][] = [[6, 14], [4, 16], [3, 17], [2, 18]];
  rows.forEach(([x0, x1], i) => {
    rects(ctx, edge, [[x0, 2 + i, x1 - x0, 1]]);
    rects(ctx, fill, [[x0 + 1, 2 + i, x1 - x0 - 2, 1]]);
  });
  rects(ctx, edge, [[2, 6, 16, 20]]);
  rects(ctx, fill, [[3, 6, 14, 19]]);
  rects(ctx, edge, [[0, 24, 20, 2]]);
};

const STONES: Record<Cause, Draw> = {
  other: (ctx) => {
    archBody(ctx, PAL.stone, PAL.ink);
    rects(ctx, PAL.stoneDark, [[9, 8, 2, 8], [6, 10, 8, 2]]);
  },
  spike: (ctx) => {
    archBody(ctx, PAL.stone, PAL.ink);
    rects(ctx, PAL.ink, [[4, 8, 2, 12], [9, 5, 2, 15], [14, 9, 2, 11]]);
    rects(ctx, PAL.mint, [[4, 8, 2, 1], [9, 5, 2, 1], [14, 9, 2, 1]]);
    rects(ctx, PAL.blood, [[4, 12, 2, 2], [9, 12, 2, 2], [14, 14, 2, 2]]);
  },
  door: (ctx) => {
    archBody(ctx, PAL.charcoal, PAL.ink);
    rects(ctx, PAL.ink, [[5, 3, 3, 10], [11, 8, 4, 12], [7, 15, 5, 8]]);
    rects(ctx, PAL.ember, [[4, 22, 2, 2], [12, 20, 2, 2], [9, 23, 2, 1]]);
    rects(ctx, PAL.blood, [[5, 21, 1, 1], [13, 19, 1, 1]]);
  },
  fall: (ctx) => {
    archBody(ctx, PAL.stone, PAL.ink);
    rects(ctx, PAL.ink, [[10, 2, 1, 4], [9, 6, 1, 3], [8, 9, 1, 3], [9, 12, 1, 3], [10, 15, 1, 4], [11, 19, 1, 4]]);
    rects(ctx, PAL.white, [[11, 6, 1, 3], [10, 9, 1, 3], [11, 12, 1, 3]]);
  },
  fog: (ctx) => {
    archBody(ctx, PAL.plum, PAL.ink);
    rects(ctx, PAL.lavender, [[4, 10, 12, 2], [6, 14, 10, 2], [3, 18, 11, 2], [7, 22, 9, 1]]);
    rects(ctx, PAL.mint, [[8, 6, 1, 1], [11, 6, 1, 1]]);
  },
  crush: (ctx) => {
    rects(ctx, PAL.ink, [[0, 14, 22, 12]]);
    rects(ctx, PAL.stone, [[1, 15, 20, 9]]);
    rects(ctx, PAL.ink, [[5, 18, 3, 1], [14, 18, 3, 1], [9, 21, 4, 1]]);
    rects(ctx, PAL.stoneDark, [[1, 23, 20, 1]]);
  },
};

const stoneSize = (c: Cause): [number, number] => (c === 'crush' ? [22, 26] : [20, 26]);

const makeGlow = (ctx: CanvasRenderingContext2D, w: number, h: number): void => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, rgba('mint', 0.85));
  g.addColorStop(1, rgba('mint', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};

const makeDoor = (cracked: boolean): Draw => (ctx) => {
  rects(ctx, PAL.ink, [[0, 6, 32, 42], [4, 2, 24, 4], [8, 0, 16, 2]]);
  rects(ctx, PAL.brown, [[2, 8, 28, 40], [6, 4, 20, 4], [10, 2, 12, 2]]);
  const g = ctx.createLinearGradient(0, 8, 0, 48);
  g.addColorStop(0, PAL.mint);
  g.addColorStop(1, PAL.teal);
  ctx.fillStyle = g;
  ctx.fillRect(6, 10, 20, 38);
  rects(ctx, PAL.white, [[8, 12, 3, 30]]);
  rects(ctx, PAL.ink, [[22, 30, 3, 3]]);
  if (cracked) rects(ctx, PAL.purple, [[20, 4, 2, 1], [19, 5, 1, 1]]); // the tell
};

/** Generate every texture once. All art is drawn in code; no external assets. */
export const buildTextures = (scene: Phaser.Scene): void => {
  makeTexture(scene, 'player', 12, 16, (ctx) => drawSprite(ctx, PLAYER, true));
  makeTexture(scene, 'ghost', 12, 16, (ctx) => {
    drawSprite(ctx, PLAYER);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = PAL.mint;
    ctx.fillRect(0, 0, 12, 16);
  });
  CAUSES.forEach((c) => {
    const [w, h] = stoneSize(c);
    makeTexture(scene, stoneFor(c), w, h, STONES[c]);
  });
  // The game's own graves: a plum stone with a bright mint edge and a little star.
  makeTexture(scene, 'stoneGame', 20, 26, (ctx) => {
    archBody(ctx, PAL.plum, PAL.mint);
    rects(ctx, PAL.mint, [[9, 7, 2, 2], [7, 9, 6, 2], [8, 11, 4, 2], [7, 13, 2, 2], [11, 13, 2, 2]]);
  });
  makeTexture(scene, 'glow', 48, 48, makeGlow);
  makeTexture(scene, 'light', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, rgba('white', 1));
    g.addColorStop(0.6, rgba('white', 0.6));
    g.addColorStop(1, rgba('white', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  makeTexture(scene, 'door', 32, 48, makeDoor(false));
  makeTexture(scene, 'doorFake', 32, 48, makeDoor(true));
  makeTexture(scene, 'rock', 16, 16, (ctx) => {
    rects(ctx, PAL.brown, [[0, 0, 16, 16]]);
    rects(ctx, PAL.purple, [[0, 0, 16, 3]]);
    rects(ctx, PAL.teal, [[0, 0, 16, 1]]);
    rects(ctx, PAL.ink, [[0, 8, 16, 1], [8, 0, 1, 8], [4, 8, 1, 8], [12, 8, 1, 8]]);
  });
  makeTexture(scene, 'mover', 16, 16, (ctx) => {
    rects(ctx, PAL.ink, [[0, 0, 16, 16]]);
    rects(ctx, PAL.lilac, [[0, 1, 16, 14]]);
    rects(ctx, PAL.teal, [[0, 1, 16, 2]]);
    rects(ctx, PAL.purple, [[0, 12, 16, 3]]);
  });
  makeTexture(scene, 'spikes', 16, 16, (ctx) => {
    ctx.fillStyle = PAL.ink;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(8, 0);
    ctx.lineTo(16, 16);
    ctx.fill();
    ctx.fillStyle = PAL.stone;
    ctx.beginPath();
    ctx.moveTo(3, 16);
    ctx.lineTo(8, 4);
    ctx.lineTo(13, 16);
    ctx.fill();
    rects(ctx, PAL.white, [[7, 4, 2, 6]]);
  });
  makeTexture(scene, 'gate', 8, 16, (ctx) => {
    rects(ctx, PAL.ink, [[0, 0, 8, 16]]);
    rects(ctx, PAL.stoneDark, [[1, 0, 6, 16]]);
    rects(ctx, PAL.stone, [[2, 0, 2, 16]]);
  });
  makeTexture(scene, 'spark', 3, 3, (ctx) => rects(ctx, PAL.white, [[0, 0, 3, 3]]));
  makeTexture(scene, 'bg', 960, 540, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, PAL.night);
    g.addColorStop(1, PAL.plum);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = (i * 197) % w;
      const y = (i * 89) % (h - 120);
      ctx.fillStyle = i % 7 === 0 ? PAL.mint : rgba('white', 0.5);
      ctx.fillRect(x, y, i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1);
    }
  });
  buildScenery(scene);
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
