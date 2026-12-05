import * as Phaser from 'phaser';
import { rgba } from '../shared/theme.ts';
import type { Grave } from '../shared/types.ts';
import { VIEW_H, VIEW_W } from './view.ts';

const SCALE = 2; // overlay renders at half resolution, then stretches
const PLAYER_RADIUS = 70;

export const lightRadius = (score: number): number => (score <= 0 ? 14 : Math.min(110, 22 + score * 8));

const makeLight = (): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, rgba('white', 1));
    g.addColorStop(0.55, rgba('white', 0.65));
    g.addColorStop(1, rgba('white', 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return c;
};

/**
 * Pitch Black: a screen-space dark overlay with light circles around the player and the graves in view.
 * A grave's light radius scales with its score, so the level is lit by upvoted advice (and lies).
 */
export class Darkness {
  private readonly tex: Phaser.Textures.CanvasTexture;
  private readonly light = makeLight();
  private readonly w = Math.round(VIEW_W / SCALE);
  private readonly h = Math.round(VIEW_H / SCALE);
  private graves: readonly Grave[] = [];

  constructor(scene: Phaser.Scene) {
    if (scene.textures.exists('dark')) scene.textures.remove('dark');
    const tex = scene.textures.createCanvas('dark', this.w, this.h);
    if (!tex) throw new Error('darkness texture failed');
    this.tex = tex;
    scene.add.image(0, 0, 'dark').setOrigin(0).setDisplaySize(VIEW_W, VIEW_H).setScrollFactor(0).setDepth(20);
  }

  setGraves(graves: readonly Grave[]): void {
    this.graves = graves;
  }

  /** Redraw for the camera position and the player's world position. */
  update(camX: number, camY: number, px: number, py: number): void {
    const ctx = this.tex.getContext();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgba('night', 0.965);
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'destination-out';
    for (const g of this.graves) {
      const sx = g.x - camX;
      const sy = g.y - 10 - camY;
      const r = lightRadius(g.score);
      if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) continue;
      ctx.globalAlpha = g.score <= -5 ? 0.35 : 1;
      ctx.drawImage(this.light, (sx - r) / SCALE, (sy - r) / SCALE, (r * 2) / SCALE, (r * 2) / SCALE);
    }
    ctx.globalAlpha = 1;
    const pr = PLAYER_RADIUS;
    ctx.drawImage(this.light, (px - camX - pr) / SCALE, (py - camY - pr) / SCALE, (pr * 2) / SCALE, (pr * 2) / SCALE);
    ctx.globalCompositeOperation = 'source-over';
    this.tex.refresh();
  }
}
