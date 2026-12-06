import * as Phaser from 'phaser';
import { cuesFor } from '../shared/snake/cues.ts';
import type { CueKind } from '../shared/snake/cues.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { num } from '../shared/theme.ts';

/** How the cue ring looks: a thin, faint white ring. It flashes brighter when the action lands. */
const RING = { width: 1.5, alpha: 0.25 };
const FLASH_SECONDS = 0.3;
type Flash = { x: number; y: number; r: number; t: number };

/**
 * The ring that says "this, now" (see shared/snake/cues.ts for when and where). Live rounds and the training use this
 * same view with the same rules. Redrawn every frame.
 */
export class CueView {
  private readonly g: Phaser.GameObjects.Graphics;
  private flashes: Flash[] = [];

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(69);
  }

  /** The action landed on this spot (a bite or a lunge hit): the ring flashes there. */
  flash(x: number, y: number, r: number): void {
    this.flashes.push({ x, y, r, t: 0 });
  }

  update(w: World, me: Snake | undefined, allow: readonly CueKind[], zoom: number, dt: number, active: boolean): void {
    this.g.clear();
    if (active) {
      for (const c of cuesFor(w, me, allow)) {
        const target = w.snakes.find((s) => s.id === c.id);
        const r = c.kind === 'lunge' && target ? target.r * 1.9 + 10 : 15;
        this.g.lineStyle(RING.width / zoom, num('snow'), RING.alpha).strokeCircle(c.x, c.y, r);
      }
    }
    this.flashes = this.flashes.filter((f) => (f.t += dt) < FLASH_SECONDS);
    for (const f of this.flashes) {
      const p = f.t / FLASH_SECONDS;
      this.g.lineStyle((2.5 * (1 - p) + 1) / zoom, num('snow'), 0.95 * (1 - p)).strokeCircle(f.x, f.y, f.r * (1 + 0.8 * p));
    }
  }
}
