import { BASE_SPEED, LUNGE_COST, START_MASS, lengthFor } from './constants.ts';
import { angleDiff, inHotZone } from './geom.ts';
import { bodyReach, headReach, tailStart } from './hit.ts';
import { TUNING } from './tuning.ts';
import { ORB } from './types.ts';
import type { Snake, World } from './types.ts';

/**
 * How hard bots go after the human, 0..1. For the grace period after the player spawns it is 0: bots still eat,
 * flee and avoid, but do not hunt or cut the player off. Then it ramps to 1. With no human it is always 1.
 */
export const aggression = (w: World): number => {
  const p = w.snakes.find((s) => s.id === w.playerId);
  if (!p) return 1;
  const since = w.round.t - p.spawnedAt - TUNING.bots.graceSeconds;
  return Math.max(0, Math.min(1, since / TUNING.bots.rampSeconds));
};

/** How many ticks a bot waits between decisions. Sharper bots react faster. */
export const thinkInterval = (s: Snake): number => Math.max(4, Math.round(14 - 9 * s.skill));

/** Would a snake of `s`'s size die standing at (x, y)? Bodies of others and the wall count. */
const deadly = (w: World, s: Snake, x: number, y: number, pad: number): boolean => {
  if (Math.hypot(x, y) > w.round.wallR - s.r - 12) return true;
  const reach = headReach(s) + pad;
  for (const o of w.snakes) {
    if (!o.alive || o === s) continue;
    const far = lengthFor(o.mass) + reach + 40;
    if (Math.abs(o.x - x) > far || Math.abs(o.y - y) > far) continue;
    const rr = (reach + bodyReach(o)) ** 2;
    // The tail is a bite, not a wall, so bots do not steer away from it.
    const end = tailStart(o);
    for (let k = 0; k < end; k++) {
      const dx = (o.segs[k * 2] ?? 0) - x;
      const dy = (o.segs[k * 2 + 1] ?? 0) - y;
      if (dx * dx + dy * dy < rr) return true;
    }
  }
  return false;
};

const OFFSETS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3];

/** The heading closest to `desired` that does not run into a body or the wall within the look-ahead. */
const steer = (w: World, s: Snake, desired: number): number => {
  const look = 55 + 110 * s.skill;
  for (const off of OFFSETS) {
    const a = desired + off;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    if (!deadly(w, s, s.x + c * look * 0.5, s.y + sn * look * 0.5, 4) && !deadly(w, s, s.x + c * look, s.y + sn * look, 4)) return a;
  }
  return Math.atan2(-s.y, -s.x);
};

const bestOrbAngle = (w: World, s: Snake): number | null => {
  let best = 0;
  let angle: number | null = null;
  for (const o of w.orbs) {
    const dx = o.x - s.x;
    const dy = o.y - s.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 520 * 520) continue;
    const d = Math.sqrt(d2);
    const value = o.v * (inHotZone(w, o.x, o.y) ? 2 : 1) * (o.kind === ORB.LOOT ? 1.6 : 1);
    const score = value / (d + 70);
    if (score > best) {
      best = score;
      angle = Math.atan2(o.y - s.y, o.x - s.x);
    }
  }
  return angle;
};

const nearestThreat = (w: World, s: Snake): { snake: Snake; d: number } | null => {
  let found: { snake: Snake; d: number } | null = null;
  for (const o of w.snakes) {
    if (!o.alive || o === s || o.mass < s.mass * 0.95) continue;
    const d = Math.hypot(o.x - s.x, o.y - s.y);
    if (d < 240 + o.r && (!found || d < found.d)) found = { snake: o, d };
  }
  return found;
};

/** Where to aim to cut across in front of `t`. */
const interceptAngle = (s: Snake, t: Snake): number => {
  const d = Math.hypot(t.x - s.x, t.y - s.y);
  const lead = BASE_SPEED * (d / (BASE_SPEED * 1.4)) + 50;
  return Math.atan2(t.y + Math.sin(t.angle) * lead - s.y, t.x + Math.cos(t.angle) * lead - s.x);
};

/** The heading to the middle of 	's tail, so a tail-hunter bites the fuse instead of meeting the head. */
const tailAngle = (s: Snake, t: Snake): number => {
  const k = Math.min(t.segCount - 1, tailStart(t) + 1);
  return Math.atan2((t.segs[k * 2 + 1] ?? t.y) - s.y, (t.segs[k * 2] ?? t.x) - s.x);
};

/** Attack a target: aim ahead of it (or at its tail), boost to close in, lunge when lined up. */
const attack = (s: Snake, t: Snake, atTail = false): number => {
  const a = atTail ? tailAngle(s, t) : interceptAngle(s, t);
  const d = Math.hypot(t.x - s.x, t.y - s.y);
  const aligned = Math.abs(angleDiff(s.angle, a)) < 0.35;
  if (aligned && d > 110 && d < 380 && s.mass > START_MASS + 6) s.wantBoost = true;
  if (aligned && d < 170 && s.lungeCd === 0 && s.mass >= START_MASS + LUNGE_COST + 2) s.wantLunge = true;
  return a;
};

const preyFor = (w: World, s: Snake, allowPlayer: boolean): Snake | null => {
  let pick: Snake | null = null;
  let score = Infinity;
  for (const o of w.snakes) {
    if (!o.alive || o === s || o.mass > s.mass * 1.4 || (o.kind === 'player' && !allowPlayer)) continue;
    const d = Math.hypot(o.x - s.x, o.y - s.y);
    if (d < 520 && d < score) {
      score = d;
      pick = o;
    }
  }
  return pick;
};

const biggestOther = (w: World, s: Snake, allowPlayer: boolean): Snake | null => {
  let pick: Snake | null = null;
  for (const o of w.snakes) {
    if (!o.alive || o === s || (o.kind === 'player' && !allowPlayer)) continue;
    if (Math.hypot(o.x - s.x, o.y - s.y) < 900 && (!pick || o.mass > pick.mass)) pick = o;
  }
  return pick && pick.mass > s.mass * 0.8 ? pick : null;
};

/** Decide what a bot does for the next few ticks: set its heading, boost and lunge wishes. */
export const think = (w: World, s: Snake): void => {
  s.wantBoost = false;
  s.wantLunge = false;
  const threat = nearestThreat(w, s);
  const allowPlayer = w.rng.chance(aggression(w));
  let desired: number;

  if (threat && threat.d < 230) {
    desired = Math.atan2(s.y - threat.snake.y, s.x - threat.snake.x);
    s.wantBoost = s.mass > START_MASS + 4 && threat.d < 150;
  } else if (s.personality === 'ambusher' && w.rng.chance(0.45)) {
    const prey = preyFor(w, s, allowPlayer);
    desired = prey ? attack(s, prey) : (bestOrbAngle(w, s) ?? s.angle);
  } else if (s.personality === 'hunter') {
    const big = biggestOther(w, s, allowPlayer);
    desired = big ? attack(s, big, true) : (bestOrbAngle(w, s) ?? s.angle);
  } else {
    const orb = bestOrbAngle(w, s);
    desired = orb ?? s.angle + w.rng.range(-0.6, 0.6);
    if (orb !== null && s.mass > START_MASS + 12 && w.rng.chance(0.12)) s.wantBoost = true;
  }

  if (Math.hypot(s.x, s.y) > w.round.wallR - 170) desired = Math.atan2(-s.y, -s.x);
  // Sloppier bots sometimes skip the safety check for one decision: that is how they die.
  const careless = w.rng.chance((1 - s.skill) * 0.04);
  const heading = careless ? desired : steer(w, s, desired);
  s.aim = heading + w.rng.range(-1, 1) * 0.12 * (1 - s.skill);
};
