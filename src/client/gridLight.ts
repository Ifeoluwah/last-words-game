import * as Phaser from 'phaser';
import { FX, num } from '../shared/theme.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { MOBILE_FX } from './fx.ts';

/** The hex grid's geometry in world units: pointy hexes of radius 52, 90 apart, rows 78 apart (see artgen.ts). */
const HEX_R = 52;
const COL = 90;
const ROW = 78;

/**
 * The grid brightens a little around moving snakes. The base grid is a texture; this draws only the few hexagons near
 * each snake, once each, with a brightness that falls off with distance. Touch screens light fewer cells and fewer
 * snakes (FX.grid in theme.ts).
 */
export class GridLight {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly corners: { x: number; y: number }[] = [];
  private readonly cells = new Map<number, { x: number; y: number; a: number }>();
  /** The floor's top-left corner in the world: the grid's phase starts there. */
  constructor(scene: Phaser.Scene, private readonly origin: number) {
    this.gfx = scene.add.graphics().setDepth(-9);
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k - 30);
      this.corners.push({ x: HEX_R * Math.cos(a), y: HEX_R * Math.sin(a) });
    }
  }
  private light(s: Snake, rings: number): void {
    const reach = (rings + 0.5) * COL;
    const j0 = Math.round((s.y - this.origin) / ROW);
    const i0 = Math.round((s.x - this.origin - j0 * (COL / 2)) / COL);
    for (let dj = -rings; dj <= rings; dj++) {
      const j = j0 + dj;
      for (let di = -rings - 1; di <= rings + 1; di++) {
        const i = i0 + di;
        const x = this.origin + i * COL + j * (COL / 2);
        const y = this.origin + j * ROW;
        const d = Math.hypot(x - s.x, y - s.y);
        if (d > reach) continue;
        const a = FX.grid.litAlpha * (1 - d / reach) ** 1.4 * (s.boosting ? 1.4 : 1);
        const key = (j + 4096) * 8192 + (i + 4096);
        const cell = this.cells.get(key);
        if (!cell) this.cells.set(key, { x, y, a });
        else if (a > cell.a) cell.a = a;
      }
    }
  }
  update(w: World, view: Phaser.Geom.Rectangle, zoom: number): void {
    const g = this.gfx.clear();
    this.cells.clear();
    if (w.mods.dark) return;
    const rings = MOBILE_FX ? FX.grid.ringsMobile : FX.grid.rings;
    const max = MOBILE_FX ? FX.grid.maxSnakesMobile : FX.grid.maxSnakes;
    const cx = view.centerX;
    const cy = view.centerY;
    // Your snake first, then the ones nearest the middle of the screen, up to the cap.
    const near = w.snakes
      .filter((s) => s.alive && s.x > view.x - 120 && s.x < view.right + 120 && s.y > view.y - 120 && s.y < view.bottom + 120)
      .sort((a, b) => (a.id === w.playerId ? -1 : b.id === w.playerId ? 1 : Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)))
      .slice(0, max);
    for (const s of near) this.light(s, rings);
    for (const c of this.cells.values()) {
      g.lineStyle(FX.grid.lineWidth * 2 / zoom, num('snow'), Math.min(0.5, c.a));
      g.beginPath();
      for (const [k, p] of this.corners.entries()) {
        if (k === 0) g.moveTo(c.x + p.x, c.y + p.y);
        else g.lineTo(c.x + p.x, c.y + p.y);
      }
      g.closePath();
      g.strokePath();
    }
  }
}
