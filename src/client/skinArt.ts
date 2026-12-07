import * as Phaser from 'phaser';
import { HORN } from '../shared/skins.ts';
import { css } from '../shared/theme.ts';

type Draw = (ctx: CanvasRenderingContext2D) => void;

const canvasTexture = (scene: Phaser.Scene, key: string, w: number, h: number, draw: Draw): void => {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex?.getContext();
  if (!tex || !ctx) return;
  draw(ctx);
  tex.refresh();
};

/** A point `r` px from (cx, cy) at `deg` degrees (0 = facing right, the way a snake's head points). */
const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];

/**
 * Textures the skins need that are not in the sprite manifest. Drawn here in code, so no new image files. They are
 * white with a little shading so a tint gives them their colour (theme.ts), like every other sprite.
 */
export const makeSkinTextures = (scene: Phaser.Scene): void => {
  canvasTexture(scene, 'chevron', 32, 32, (ctx) => {
    ctx.strokeStyle = css('white');
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(7, 23);
    ctx.lineTo(16, 9);
    ctx.lineTo(25, 23);
    ctx.stroke();
  });
  // Gilded Fang's back scale: a diamond, long along the body (texture "up" is along the body, like the chevron).
  canvasTexture(scene, 'scale', 32, 32, (ctx) => {
    ctx.fillStyle = css('white');
    ctx.beginPath();
    ctx.moveTo(16, 4);
    ctx.lineTo(25, 16);
    ctx.lineTo(16, 28);
    ctx.lineTo(7, 16);
    ctx.closePath();
    ctx.fill();
  });
  // Synthwave Wyrm's ripple: two rings of small square grid dots (not a hexagon: that shape is the Phase Shield's).
  canvasTexture(scene, 'ripple', 64, 64, (ctx) => {
    ctx.fillStyle = css('white');
    for (const [r, n, s] of [[28, 24, 3], [18, 16, 2.4]] as const) {
      for (let i = 0; i < n; i++) {
        const [x, y] = polar(32, 32, r, (360 / n) * i);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    }
  });
  // Gilded Fang's horns, for a head facing right and drawn at the head sprite's scale: the head disc is 32 px across
  // (radius 16) at the centre of this 96 px canvas. Two curved horns rise from the sides of the head (shape: HORN).
  canvasTexture(scene, 'horns', 96, 96, (ctx) => {
    const c = 48;
    for (const side of [-1, 1]) {
      const [b1, k1, tip, k2, b2] = HORN.map(([r, deg]) => polar(c, c, r, deg * side));
      if (!b1 || !k1 || !tip || !k2 || !b2) return;
      ctx.beginPath();
      ctx.moveTo(...b1);
      ctx.quadraticCurveTo(...k1, ...tip);
      ctx.quadraticCurveTo(...k2, ...b2);
      ctx.closePath();
      ctx.fillStyle = css('white');
      ctx.fill();
      // A darker inner edge so the horn reads as metal, not a flat shape, once tinted gold.
      ctx.strokeStyle = css('stone');
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });
};
