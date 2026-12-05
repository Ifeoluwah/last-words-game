import * as Phaser from 'phaser';
import { rgba } from '../shared/theme.ts';
import type { Grave } from '../shared/types.ts';

const SCALE = 2; // overlay renders at half resolution, then stretches
const PLAYER_RADIUS = 64;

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

export const lightRadius = (score: number): number => (score <= 0 ? 14 : Math.min(110, 22 + score * 8));

/**
 * Pitch Black: dark overlay with light circles around the player and graves.
 * A grave's light radius scales with its score, so the level is lit by upvoted advice (and lies).
 */
export class Darkness {
  private readonly tex: Phaser.Textures.CanvasTexture;
  private readonly base: HTMLCanvasElement;
  private readonly light: HTMLCanvasElement;
  private readonly w: number;
  private readonly h: number;
  private lastKey = '';

  constructor(scene: Phaser.Scene, width: number, height: number) {
    this.w = Math.round(width / SCALE);
    this.h = Math.round(height / SCALE);
    if (scene.textures.exists('dark')) scene.textures.remove('dark');
    const tex = scene.textures.createCanvas('dark', this.w, this.h);
    if (!tex) throw new Error('darkness texture failed');
    this.tex = tex;
    this.base = document.createElement('canvas');
    this.base.width = this.w;
    this.base.height = this.h;
    this.light = makeLight();
    scene.add.image(0, 0, 'dark').setOrigin(0).setDisplaySize(width, height).setDepth(20);
    this.setGraves([]);
  }

  setGraves(graves: readonly Grave[]): void {
    const ctx = this.base.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba('night', 0.965);
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'destination-out';
    for (const g of graves) {
      const r = lightRadius(g.score) / SCALE;
      ctx.globalAlpha = g.score <= -5 ? 0.35 : 1;
      ctx.drawImage(this.light, g.x / SCALE - r, (g.y - 10) / SCALE - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    this.lastKey = '';
  }

  update(px: number, py: number): void {
    const key = `${Math.round(px / 2)},${Math.round(py / 2)}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const ctx = this.tex.getContext();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.drawImage(this.base, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    const r = PLAYER_RADIUS / SCALE;
    ctx.drawImage(this.light, px / SCALE - r, py / SCALE - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
    this.tex.refresh();
  }
}
