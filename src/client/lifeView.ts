import { TUNING } from '../shared/snake/tuning.ts';
import type { Snake, World } from '../shared/snake/types.ts';

const L = TUNING.life;

/** Shortest signed angle from a to b. */
const turnTo = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * "Living snakes", the parts snakeView draws from: eyes that look at the nearest head (or where the snake is
 * turning), and a bulge that travels down the body after a meal. Visual only; it reads the world and never changes it.
 */
export class LifeView {
  /** Per snake: when (round time) each meal still travelling down the body was swallowed, and how big it was. */
  private readonly meals = new Map<number, { t: number; amp: number }[]>();
  /** Per snake: where its eyes look, as an angle relative to its heading (eased). */
  private readonly looks = new Map<number, number>();

  /** A snake ate something: start a bulge at the head. */
  eat(w: World, snakeId: number, v: number): void {
    const list = (this.meals.get(snakeId) ?? []).filter((m) => w.round.t - m.t < L.bulgeSeconds);
    if (list.length >= L.bulgeMax) return;
    list.push({ t: w.round.t, amp: v >= L.bulgeBigFrom ? L.bulgeBig : L.bulgeSmall });
    this.meals.set(snakeId, list);
  }

  /** How much wider body point `i` is drawn right now (1 = normal), from the meals passing through it. */
  swell(w: World, s: Snake, i: number): number {
    const list = this.meals.get(s.id);
    if (!list || list.length === 0) return 1;
    let k = 1;
    for (const m of list) {
      const p = (w.round.t - m.t) / L.bulgeSeconds;
      if (p < 0 || p > 1) continue;
      const d = (i - p * (s.segCount - 1)) / L.bulgeWidth;
      // Fades out over the last stretch so it does not pop at the tail.
      k += m.amp * Math.exp(-d * d) * Math.min(1, (1 - p) * 4);
    }
    return k;
  }

  /**
   * Pupil offset for snake `s`, in eye-texture pixels along the world axes (multiply by the eye's scale). The player
   * watches the nearest head in range; everyone else watches the player when close, else looks where they are turning.
   */
  pupils(w: World, s: Snake, dt: number): { x: number; y: number } {
    let target = turnTo(s.angle, s.aim) * 1.5;
    const me = w.playerId !== null ? w.snakes.find((o) => o.id === w.playerId) : undefined;
    let best: number = L.lookRange;
    const consider = (o: Snake): void => {
      const d = Math.hypot(o.x - s.x, o.y - s.y);
      if (d < best) {
        best = d;
        target = turnTo(s.angle, Math.atan2(o.y - s.y, o.x - s.x));
      }
    };
    if (s.id === w.playerId) {
      for (const o of w.snakes) if (o.alive && o.id !== s.id) consider(o);
    } else if (me?.alive) consider(me);
    // Eyes cannot look backwards: past the side they hold at the side.
    target = Math.max(-1.4, Math.min(1.4, target));
    const was = this.looks.get(s.id) ?? 0;
    const now = was + (target - was) * (1 - Math.exp(-dt * L.lookEase));
    this.looks.set(s.id, now);
    const a = s.angle + now;
    return { x: Math.cos(a) * L.pupilShift, y: Math.sin(a) * L.pupilShift };
  }

  /** A new round: forget everyone's meals and gazes. */
  clear(): void {
    this.meals.clear();
    this.looks.clear();
  }
}
