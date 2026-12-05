import * as Phaser from 'phaser';

export type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export const makeTexture = (scene: Phaser.Scene, key: string, w: number, h: number, draw: Draw): void => {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);
  tex.refresh();
};

export const rects = (ctx: CanvasRenderingContext2D, color: string, list: readonly (readonly [number, number, number, number])[]): void => {
  ctx.fillStyle = color;
  for (const [x, y, w, h] of list) ctx.fillRect(x, y, w, h);
};

