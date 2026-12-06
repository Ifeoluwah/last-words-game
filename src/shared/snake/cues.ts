import { HEAD_WIN_RATIO, LUNGE_COST, START_MASS } from './constants.ts';
import { angleDiff } from './geom.ts';
import { TUNING } from './tuning.ts';
import type { Snake, World } from './types.ts';
import { isProtected } from './world.ts';

/**
 * The one cue that points at "do something here". It is used in live rounds and in training, with exactly these rules,
 * so what the training teaches is what a round shows.
 *
 * - `lunge`: a ring on an enemy's head, only when a lunge there would win: you are at least 20% bigger (so you win the
 *   head-to-head), the lunge is off cooldown, and the head is in range and in front of you.
 * - `snip`: otherwise, a ring on the glowing tail tip of a nearby enemy that can be bitten.
 */
export type CueKind = 'lunge' | 'snip';
export type Cue = { kind: CueKind; id: number; x: number; y: number };

export const CUE = {
  /** How far away (head to head) a lunge cue still shows, in world pixels. A lunge covers about 120. */
  lungeRange: 200,
  /** The target must be within this angle of where you are heading. */
  lungeCone: 0.9,
  /** How far away a tail tip still gets a ring. */
  snipRange: 240,
  /** At most this many rings at once. */
  most: 2,
} as const;

const alive = (w: World, o: Snake, me: Snake): boolean => o !== me && o.alive && o.kind !== 'live' && !isProtected(w, o);

/** Where on the screen to put rings right now. Empty when there is nothing safe or useful to point at. */
export const cuesFor = (w: World, me: Snake | undefined, allow: readonly CueKind[] = ['lunge', 'snip']): Cue[] => {
  if (!me || !me.alive) return [];
  const out: Cue[] = [];
  if (allow.includes('lunge') && me.lungeCd === 0 && me.lungeT <= 0 && me.mass >= START_MASS + LUNGE_COST) {
    for (const o of w.snakes) {
      if (!alive(w, o, me) || me.mass < o.mass * HEAD_WIN_RATIO) continue;
      const d = Math.hypot(o.x - me.x, o.y - me.y);
      if (d > CUE.lungeRange || Math.abs(angleDiff(me.angle, Math.atan2(o.y - me.y, o.x - me.x))) > CUE.lungeCone) continue;
      out.push({ kind: 'lunge', id: o.id, x: o.x, y: o.y });
    }
  }
  if (out.length > 0) return out.slice(0, CUE.most);
  if (!allow.includes('snip')) return [];
  const tails: { cue: Cue; d: number }[] = [];
  for (const o of w.snakes) {
    if (!alive(w, o, me) || w.round.t < o.snipImmuneUntil || o.mass <= TUNING.snip.minMass + 1 || o.segCount < 3) continue;
    const x = o.segs[(o.segCount - 1) * 2] ?? o.x;
    const y = o.segs[(o.segCount - 1) * 2 + 1] ?? o.y;
    const d = Math.hypot(x - me.x, y - me.y);
    if (d <= CUE.snipRange) tails.push({ cue: { kind: 'snip', id: o.id, x, y }, d });
  }
  return tails.sort((a, b) => a.d - b.d).slice(0, CUE.most).map((t) => t.cue);
};
