import * as Phaser from 'phaser';
import { HINT_TEXT } from '../shared/snake/tutorial.ts';
import { tailStart } from '../shared/snake/hit.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { FONT_FAMILY, ROLE, css } from '../shared/theme.ts';
import { HINT_FORCED } from './arenaConfig.ts';
import { GuideView } from './guideView.ts';
import { remember, remembered } from './hint.ts';
import { hintSpot } from './hintSpot.ts';

type Which = 'tail' | 'reclaim' | 'wall';
const KEY: Record<Which, string> = { tail: 'vr.hint.tail', reclaim: 'vr.hint.reclaim', wall: 'vr.hint.wall' };

/** How close your head must be to an enemy's glowing tail, and for how long, before the tail hint appears. */
const NEAR = 90;
const DWELL = 1.0;
const SECONDS: Record<Which, number> = { tail: 3.5, reclaim: 6, wall: 4 };
/** The wall banner needs a screen at least this tall to stay clear of the snake and the clock. */
const MIN_HEIGHT = 420;
/** The line from the ghost toward its orbs is at most this long (world units). */
const POINTER = 170;

/**
 * Three hints for the first real round, each shown once, ever (the browser remembers). They sit beside the snake, never on
 * it, and stay out of the top strip where the clock is.
 */
export class SmartHints {
  private readonly done: Record<Which, boolean>;
  private current: { which: Which; left: number; snips: number } | null = null;
  private near = 0;
  /** The enemy tail point that started the dwell, so the label keeps clear of it. */
  private tailAt: { x: number; y: number } | null = null;
  private readonly label: Phaser.GameObjects.Text;
  constructor(
    scene: Phaser.Scene,
    private readonly guide: GuideView,
  ) {
    this.done = { tail: remembered(KEY.tail), reclaim: remembered(KEY.reclaim), wall: remembered(KEY.wall) };
    this.label = scene.add
      .text(0, 0, '', { fontFamily: FONT_FAMILY, fontSize: '19px', color: css('white'), stroke: css('ink'), strokeThickness: 5, fontStyle: 'bold', align: 'center' })
      .setOrigin(0.5)
      .setDepth(160)
      .setResolution(2)
      .setVisible(false);
  }
  /** A new round starts: the dwell timer resets. What was already shown stays shown. */
  newRound(): void {
    this.near = 0;
    this.current = null;
    this.label.setVisible(false);
  }
  private show(which: Which, snips: number): void {
    this.current = { which, left: SECONDS[which], snips };
    this.done[which] = true;
    remember(KEY[which]);
  }
  private nearEnemyTail(w: World, me: Snake): { x: number; y: number } | null {
    for (const o of w.snakes) {
      if (!o.alive || o.id === me.id || o.dummy) continue;
      const from = tailStart(o);
      for (let k = from; k < o.segCount; k++) {
        if (Math.hypot((o.segs[k * 2] ?? 0) - me.x, (o.segs[k * 2 + 1] ?? 0) - me.y) < NEAR) return { x: o.segs[k * 2] ?? 0, y: o.segs[k * 2 + 1] ?? 0 };
      }
    }
    return null;
  }
  /** `active` is true only in a real round that is running (not paused, not the tutorial or the title). */
  update(w: World, me: Snake | undefined, dt: number, active: boolean, view: Phaser.Geom.Rectangle, zoom: number, time: number): void {
    this.label.setVisible(false);
    if (!active) {
      this.current = null;
      return;
    }
    if (!this.current) {
      const roomForBanner = view.height * zoom >= MIN_HEIGHT;
      // Three independent triggers, in this order of importance. (?hint=tail|reclaim|wall forces one, to test it.)
      if (HINT_FORCED === 'tail' && me?.alive) this.show('tail', me.snips);
      else if (HINT_FORCED === 'wall' && roomForBanner) this.show('wall', 0);
      else if (!this.done.reclaim && w.ghost) this.show('reclaim', 0);
      else if (!this.done.wall && w.round.suddenDeath && roomForBanner) this.show('wall', 0);
      else if (!this.done.tail && me?.alive && !w.ghost && me.snips === 0) {
        this.tailAt = this.nearEnemyTail(w, me);
        this.near = this.tailAt ? this.near + dt : Math.max(0, this.near - dt * 2);
        if (this.near >= DWELL) this.show('tail', me.snips);
      }
    }
    const c = this.current;
    if (!c) return;
    c.left -= dt;
    if (c.left <= 0) {
      this.current = null;
      return;
    }
    const k = 1 / zoom;
    if (c.which === 'tail') {
      // Gone as soon as you bite something, or die.
      if (!me?.alive || me.snips > c.snips) {
        this.current = null;
        return;
      }
      this.guide.ring(me.x, me.y, me.r * 2.4, time, zoom, ROLE.weak);
      const spot = hintSpot(me, view, zoom, this.tailAt ? [this.tailAt] : []);
      this.label.setText(HINT_TEXT.tail).setColor(css(ROLE.weak)).setPosition(spot.x, spot.y).setScale(k).setVisible(true);
    } else if (c.which === 'reclaim') {
      const g = w.ghost;
      if (!g) {
        this.current = null;
        return;
      }
      // A faint line from the ghost toward the nearest of its own glowing orbs. The existing "grab your orbs" text stays.
      let best: { x: number; y: number } | null = null;
      let bestD = Infinity;
      for (const o of w.orbs) {
        if (o.owner !== g.snakeId) continue;
        const d = Math.hypot(o.x - g.x, o.y - g.y);
        if (d < bestD) {
          bestD = d;
          best = o;
        }
      }
      if (best) this.guide.pointer(g.x, g.y, best.x, best.y, POINTER, zoom);
    } else {
      // Fixed spot, a third of the way down and never inside the clock strip, fading out at the end.
      const y = view.y + view.height * Math.max(0.3, 150 / (view.height * zoom));
      this.label.setText(HINT_TEXT.wall).setColor(css(ROLE.danger)).setPosition(view.centerX, y).setScale(k).setAlpha(Math.min(1, c.left / 0.6)).setVisible(true);
    }
  }
}
