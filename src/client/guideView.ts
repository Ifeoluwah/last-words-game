import * as Phaser from 'phaser';
import { ROLE, num } from '../shared/theme.ts';
import type { ThemeColor } from '../shared/theme.ts';
/** Pulsing rings and faint pointer lines for the tutorial and the smart hints. Redrawn every frame. */
export class GuideView {
  private readonly g: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(70);
  }
  clear(): void {
    this.g.clear();
  }
  /** A ring that swells and brightens, `r` in world units. */
  ring(x: number, y: number, r: number, time: number, zoom: number, color: ThemeColor = 'snow'): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 6);
    this.g.lineStyle(2.5 / zoom, num(color), 0.45 + 0.45 * pulse).strokeCircle(x, y, r * (1 + 0.16 * pulse));
  }
  /** A faint line leaving (x, y) toward (tx, ty), at most `len` long. */
  pointer(x: number, y: number, tx: number, ty: number, len: number, zoom: number, color: ThemeColor = ROLE.good): void {
    const d = Math.hypot(tx - x, ty - y);
    if (d < 1) return;
    const k = Math.min(len, d) / d;
    this.g.lineStyle(2 / zoom, num(color), 0.4).lineBetween(x, y, x + (tx - x) * k, y + (ty - y) * k);
  }
}
