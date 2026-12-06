import * as Phaser from 'phaser';
import { GridLight } from './gridLight.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import { TEAM_INFO, upShare } from '../shared/team.ts';
import type { TeamTotals } from '../shared/team.ts';
import { FX, ROLE, num } from '../shared/theme.ts';
import { ARENA_R } from '../shared/snake/constants.ts';
import type { World } from '../shared/snake/types.ts';

const RING_POINTS = 160;
const OUTSIDE_WIDTH = 900;
const FLOOR_SIZE = (ARENA_R + OUTSIDE_WIDTH) * 2;
const WHITE = 0xffffff;
/** Blend two 0xRRGGBB colours: 0 is `a`, 1 is `b`. */
const blend = (a: number, b: number, k: number): number => {
  const ch = (shift: number): number => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** The hex-grid floor, the crimson wall (it shrinks in sudden death) and the golden hot-zone ring. */
export class ArenaView {
  private readonly outside: Phaser.GameObjects.Graphics;
  private readonly wall: Phaser.GameObjects.Graphics;
  private readonly hot: Phaser.GameObjects.Graphics;
  private readonly floor: Phaser.GameObjects.TileSprite;
  private readonly unit: { x: number; y: number }[] = [];
  private readonly pts: Phaser.Math.Vector2[] = [];
  private tint = -1;
  private readonly light: GridLight;

  constructor(scene: Phaser.Scene) {
    // The grid tile is drawn at 2x so its lines are hairlines; show it at half size.
    this.floor = scene.add.tileSprite(0, 0, FLOOR_SIZE, FLOOR_SIZE, 'hex').setDepth(-10).setAlpha(0.9).setTileScale(1 / FX.grid.detail);
    this.light = new GridLight(scene, -FLOOR_SIZE / 2);
    this.outside = scene.add.graphics().setDepth(40);
    this.wall = scene.add.graphics().setDepth(41);
    this.hot = scene.add.graphics().setDepth(2);
    for (let i = 0; i < RING_POINTS; i++) {
      const a = (i / RING_POINTS) * Math.PI * 2;
      this.unit.push({ x: Math.cos(a), y: Math.sin(a) });
      this.pts.push(new Phaser.Math.Vector2(0, 0));
    }
  }

  /**
   * Lean the soft glow in the middle of the arena toward the leading team's colour (orange for Upvote, periwinkle for
   * Downvote). The pull is zero at an even split and reaches TUNING.arena.tintStrength at a lead of tintFullLead. Only the
   * ambient glow takes the tint: the grid lines stay neutral white, never coloured.
   */
  setSplit(totals: TeamTotals): void {
    const lead = upShare(totals) - 0.5;
    const k = TUNING.arena.tintStrength * Math.min(1, Math.abs(lead) / TUNING.arena.tintFullLead);
    const color = k <= 0 ? num('ambient') : blend(num('ambient'), num(TEAM_INFO[lead > 0 ? 'up' : 'down'].color), Math.min(1, k * 2));
    if (color === this.tint) return;
    this.tint = color;
    document.getElementById('game-container')?.style.setProperty('--arena-ambient', `#${color.toString(16).padStart(6, '0')}`);
  }

  /** The tint on the grid floor: always plain white (no tint). Read by the look check. */
  floorTint(): number {
    return this.floor.isTinted ? this.floor.tintTopLeft : WHITE;
  }
  private ring(cx: number, cy: number, r: number): Phaser.Math.Vector2[] {
    for (let i = 0; i < RING_POINTS; i++) {
      const u = this.unit[i];
      const p = this.pts[i];
      if (u && p) {
        p.x = cx + u.x * r;
        p.y = cy + u.y * r;
      }
    }
    return this.pts;
  }

  update(w: World, time: number, view: Phaser.Geom.Rectangle, zoom: number): void {
    this.light.update(w, view, zoom);
    this.floor.setAlpha(w.mods.dark ? 0.12 : 0.9);
    const r = w.round.wallR;
    const pulse = 0.55 + 0.45 * Math.sin(time * 4);
    const danger = w.round.suddenDeath ? 1 : 0;

    // Everything beyond the wall is dark, then the wall itself glows crimson.
    this.outside.clear().lineStyle(OUTSIDE_WIDTH, num('void'), 1).strokePoints(this.ring(0, 0, r + OUTSIDE_WIDTH / 2), true);
    this.wall.clear();
    this.wall.lineStyle(26, num(ROLE.dangerGlow), 0.12 + 0.12 * pulse * (1 + danger)).strokePoints(this.ring(0, 0, r), true);
    this.wall.lineStyle(10, num(ROLE.danger), 0.35 + 0.25 * pulse).strokePoints(this.ring(0, 0, r), true);
    this.wall.lineStyle(4, num('white'), 0.5 + 0.3 * pulse).strokePoints(this.ring(0, 0, r), true);

    this.hot.clear();
    const z = w.round.hot;
    if (z) {
      const left = Math.max(0, (z.endsAt - w.round.t) / 20);
      this.hot.fillStyle(num(ROLE.good), 0.07 + 0.05 * pulse).fillCircle(z.x, z.y, z.r);
      this.hot.lineStyle(14, num(ROLE.good), 0.14).strokePoints(this.ring(z.x, z.y, z.r), true);
      this.hot.lineStyle(5, num(ROLE.good), 0.5 + 0.4 * pulse * (left < 0.25 ? 1 : 0.6)).strokePoints(this.ring(z.x, z.y, z.r), true);
    }
  }
}
