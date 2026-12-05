import { css, num } from '../shared/theme.ts';
import * as Phaser from 'phaser';
import { alphaForScore, badgeFor, hasGlow } from '../shared/ranking.ts';
import type { Grave } from '../shared/types.ts';
import { stoneFor } from './assets.ts';
import { bucketGraves, MAX_PER_CELL, nearestCell } from './graveBuckets.ts';
import type { Cell } from './graveBuckets.ts';

const OFFSETS = [0, -8, 8];
const LIAR_TINT = num('moss');

/**
 * Draws every grave from a small pool of images. No per-grave update logic: the layer rebuilds
 * when data changes, and the player's proximity check only scans neighbouring grid cells.
 */
export class GraveLayer {
  private readonly scene: Phaser.Scene;
  private readonly graves = new Map<string, Grave>();
  private cells = new Map<string, Cell>();
  private readonly stones: Phaser.GameObjects.Image[] = [];
  private readonly glows: Phaser.GameObjects.Image[] = [];
  private readonly counts: Phaser.GameObjects.Text[] = [];
  private readonly candles: Phaser.GameObjects.Image[] = [];
  private readonly badges: Phaser.GameObjects.Image[] = [];
  private readonly byId = new Map<string, Phaser.GameObjects.Image>();
  private readonly mark: Phaser.GameObjects.Text;
  private mineId: string | undefined;
  private dropId: string | undefined;

  constructor(scene: Phaser.Scene, mineId: string | undefined) {
    this.scene = scene;
    this.mineId = mineId;
    this.mark = scene.add
      .text(0, 0, '▼', { fontFamily: 'monospace', fontSize: '10px', color: css('teal') })
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setVisible(false);
    scene.tweens.add({ targets: this.mark, scaleY: 0.7, duration: 500, yoyo: true, repeat: -1 });
    // One timer flickers every candle; graves have no update logic of their own.
    scene.time.addEvent({
      delay: 140,
      loop: true,
      callback: () => {
        for (const cd of this.candles) if (cd.visible) cd.setAlpha(cd.getData('base') * (0.65 + Math.random() * 0.35));
      },
    });
  }

  load(graves: readonly Grave[]): void {
    this.graves.clear();
    for (const g of graves) this.graves.set(g.id, g);
    this.rebuild();
  }

  get(id: string): Grave | undefined {
    return this.graves.get(id);
  }

  isMine(id: string): boolean {
    return id === this.mineId;
  }

  get mine(): string | undefined {
    return this.mineId;
  }

  /** Add (or replace) a grave. Passing `mine` makes it the player's own and drops their old one. */
  add(g: Grave, mine: boolean): void {
    if (mine) {
      if (this.mineId) this.graves.delete(this.mineId);
      this.mineId = g.id;
      this.dropId = g.id;
    }
    this.graves.set(g.id, g);
    this.rebuild();
  }

  /** Swap an optimistic grave for the server's version. */
  replace(tempId: string, g: Grave): void {
    this.graves.delete(tempId);
    if (this.mineId === tempId) this.mineId = g.id;
    this.graves.set(g.id, g);
    this.rebuild();
  }

  remove(id: string): void {
    this.graves.delete(id);
    if (this.mineId === id) this.mineId = undefined;
    this.rebuild();
  }

  setScore(id: string, score: number): void {
    const g = this.graves.get(id);
    if (!g || g.score === score) return;
    this.graves.set(id, { ...g, score });
    this.rebuild();
  }

  cellAt(x: number, y: number, radius: number): Cell | undefined {
    return nearestCell(this.cells, x, y, radius);
  }

  imageFor(id: string): Phaser.GameObjects.Image | undefined {
    return this.byId.get(id);
  }

  private pooled<T extends Phaser.GameObjects.GameObject>(pool: T[], i: number, make: () => T): T {
    const existing = pool[i];
    if (existing) return existing;
    const created = make();
    pool.push(created);
    return created;
  }

  rebuild(): void {
    this.cells = bucketGraves(this.graves.values());
    this.byId.clear();
    let s = 0;
    let gl = 0;
    let c = 0;
    let cn = 0;
    let bn = 0;
    this.mark.setVisible(false);
    const labelled = this.massLabels();
    for (const cell of this.cells.values()) {
      cell.graves.slice(0, MAX_PER_CELL).forEach((g, i) => {
        const img = this.pooled(this.stones, s++, () => this.scene.add.image(0, 0, 'stoneOther').setOrigin(0.5, 1).setDepth(4));
        const x = cell.x + (OFFSETS[i] ?? 0);
        const official = g.official === true;
        img
          .setTexture(official ? 'stoneGame' : stoneFor(g.cause))
          .setPosition(x, cell.y)
          .setAlpha(official ? 0.9 : alphaForScore(g.score))
          .setDepth(4 - i * 0.1)
          .setVisible(true);
        if (!official && g.score <= -5) img.setTint(LIAR_TINT);
        else img.clearTint();
        this.byId.set(g.id, img);
        if (i === 0 && !official && hasGlow(g.score)) {
          this.pooled(this.glows, gl++, () =>
            this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(3.5),
          )
            .setPosition(x, cell.y - 12)
            .setScale(0.8)
            .setAlpha(Math.min(0.4, 0.12 + g.score * 0.025))
            .setVisible(true);
        }
        if (i < 2) {
          const candle = this.pooled(this.candles, cn++, () =>
            this.scene.add.image(0, 0, 'glow').setTint(num('ember')).setScale(0.4).setBlendMode(Phaser.BlendModes.ADD).setDepth(4.5),
          );
          const base = 0.45 * alphaForScore(g.score);
          candle.setTint(official ? num('mint') : num('ember')).setData('base', base).setPosition(x + 6, cell.y - 21).setAlpha(base).setVisible(true);
        }
        const badge = official ? null : badgeFor(g.score);
        if (badge) {
          this.pooled(this.badges, bn++, () => this.scene.add.image(0, 0, 'halo').setDepth(4.6))
            .setTexture(badge === 'guardian' ? 'halo' : 'horns')
            .setPosition(x, cell.y - (badge === 'guardian' ? 28 : 29))
            .setAlpha(alphaForScore(g.score))
            .setVisible(true);
        }
        if (g.id === this.mineId) {
          this.mark.setPosition(x, cell.y - 27).setVisible(true);
          if (this.dropId === g.id) this.drop(img);
        }
      });
      const total = labelled.get(cell.key);
      if (total !== undefined) {
        this.pooled(this.counts, c++, () =>
          this.scene.add
            .text(0, 0, '', { fontFamily: 'monospace', fontSize: '11px', color: css('candle'), backgroundColor: css('deep'), padding: { x: 3, y: 1 } })
            .setOrigin(0.5, 1)
            .setDepth(5),
        )
          .setText(`×${cell.graves.length}`)
          .setPosition(cell.x, cell.y - 26)
          .setVisible(true);
      }
    }
    for (let i = s; i < this.stones.length; i++) this.stones[i]?.setVisible(false);
    for (let i = gl; i < this.glows.length; i++) this.glows[i]?.setVisible(false);
    for (let i = c; i < this.counts.length; i++) this.counts[i]?.setVisible(false);
    for (let i = cn; i < this.candles.length; i++) this.candles[i]?.setVisible(false);
    for (let i = bn; i < this.badges.length; i++) this.badges[i]?.setVisible(false);
  }

  /**
   * One count label per mass grave: only the biggest crowded cell in a neighbourhood gets it,
   * and it shows the whole neighbourhood's total. Single graves never get a label.
   */
  private massLabels(): Map<string, number> {
    const all = [...this.cells.values()];
    const mass = all.filter((c) => c.graves.length > MAX_PER_CELL);
    const near = (a: Cell, b: Cell): boolean => Math.abs(a.x - b.x) <= 48 && Math.abs(a.y - b.y) <= 48;
    const out = new Map<string, number>();
    for (const a of mass) {
      const beaten = mass.some((b) => b !== a && near(a, b) && (b.graves.length > a.graves.length || (b.graves.length === a.graves.length && b.key < a.key)));
      if (beaten) continue;
      out.set(a.key, all.filter((b) => near(a, b)).reduce((n, b) => n + b.graves.length, 0));
    }
    return out;
  }

  /** A new grave drops in with a bounce. */
  private drop(img: Phaser.GameObjects.Image): void {
    this.dropId = undefined;
    const y = img.y;
    img.y = y - 40;
    this.scene.tweens.add({ targets: img, y, duration: 420, ease: 'Bounce.easeOut' });
  }

  /** Upvote: sparkles rise. */
  sparkle(id: string): void {
    const img = this.byId.get(id);
    if (!img) return;
    for (let i = 0; i < 7; i++) {
      const p = this.scene.add
        .image(img.x + Phaser.Math.Between(-8, 8), img.y - 8, 'spark')
        .setTint(i % 2 ? num('mint') : num('candle'))
        .setDepth(8);
      this.scene.tweens.add({
        targets: p,
        y: p.y - Phaser.Math.Between(18, 38),
        alpha: 0,
        duration: Phaser.Math.Between(450, 750),
        onComplete: () => p.destroy(),
      });
    }
  }

  /** Downvote: shiver and dim a step. */
  shiver(id: string): void {
    const img = this.byId.get(id);
    if (!img) return;
    const x = img.x;
    this.scene.tweens.add({
      targets: img,
      x: { from: x - 2, to: x + 2 },
      duration: 40,
      yoyo: true,
      repeat: 5,
      onComplete: () => img.setX(x),
    });
  }
}
