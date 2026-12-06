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
  /** A chevron that pulses, `gap` away from (x, y) on the way to (tx, ty): "go this way". */
  arrow(x: number, y: number, tx: number, ty: number, gap: number, time: number, zoom: number, color: ThemeColor = 'snow'): void {
    const d = Math.hypot(tx - x, ty - y);
    if (d < gap + 40) return;
    const a = Math.atan2(ty - y, tx - x);
    const pulse = 0.5 + 0.5 * Math.sin(time * 7);
    const s = 20 * (1 + 0.15 * pulse);
    const fx = Math.cos(a);
    const fy = Math.sin(a);
    const cx = x + fx * (gap + 10 * pulse);
    const cy = y + fy * (gap + 10 * pulse);
    const tip = { x: cx + fx * s * 0.6, y: cy + fy * s * 0.6 };
    const base = { x: cx - fx * s * 0.6, y: cy - fy * s * 0.6 };
    this.g
      .lineStyle(5 / zoom, num(color), 0.6 + 0.4 * pulse)
      .beginPath()
      .moveTo(base.x - fy * s * 0.9, base.y + fx * s * 0.9)
      .lineTo(tip.x, tip.y)
      .lineTo(base.x + fy * s * 0.9, base.y - fx * s * 0.9)
      .strokePath();
  }  /** A faint line leaving (x, y) toward (tx, ty), at most `len` long. */
  pointer(x: number, y: number, tx: number, ty: number, len: number, zoom: number, color: ThemeColor = ROLE.good): void {
    const d = Math.hypot(tx - x, ty - y);
    if (d < 1) return;
    const k = Math.min(len, d) / d;
    this.g.lineStyle(2 / zoom, num(color), 0.4).lineBetween(x, y, x + (tx - x) * k, y + (ty - y) * k);
  }
}
