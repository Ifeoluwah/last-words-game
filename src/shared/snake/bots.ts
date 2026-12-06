import { BASE_SPEED, LUNGE_COST, START_MASS } from './constants.ts';
import { angleDiff, inHotZone } from './geom.ts';
import { deadly, lungeIsSafe, steer } from './botSteer.ts';
import { tailStart } from './hit.ts';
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

/** How close to a body an orb may lie before a bot treats it as bait and leaves it alone, in pixels. */
const BAIT_PAD = 34;

/** The best orb to go for, skipping any that lie right against another snake's body. */
const bestOrbAngle = (w: World, s: Snake): number | null => {
  const picks: { score: number; x: number; y: number }[] = [];
  for (const o of w.orbs) {
    const dx = o.x - s.x;
    const dy = o.y - s.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 520 * 520) continue;
    const d = Math.sqrt(d2);
    const value = o.v * (inHotZone(w, o.x, o.y) ? 2 : 1) * (o.kind === ORB.LOOT ? 1.6 : 1);
    picks.push({ score: value / (d + 70), x: o.x, y: o.y });
  }
  picks.sort((a, b) => b.score - a.score);
  for (let i = 0; i < Math.min(picks.length, 6); i++) {
    const p = picks[i];
    if (p && !deadly(w, s, p.x, p.y, BAIT_PAD)) return Math.atan2(p.y - s.y, p.x - s.x);
  }
  return null;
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

/** An ambusher only goes for snakes up to this much bigger than itself: further up it would lose the head-on and die for nothing. */
const PREY_LIMIT = 1.1;

const preyFor = (w: World, s: Snake, allowPlayer: boolean): Snake | null => {
  let pick: Snake | null = null;
  let score = Infinity;
  for (const o of w.snakes) {
    if (!o.alive || o === s || o.mass > s.mass * PREY_LIMIT || (o.kind === 'player' && !allowPlayer)) continue;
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

/**
 * While the wall closes everyone is pushed toward the middle, and bots that all dive at the centre pile up and die on each
 * other's bodies. So near the wall they go round it together instead, all one way (anticlockwise) and drifting a little
 * inward: like cars on a roundabout, bodies run alongside rather than across.
 */
const ringAngle = (s: Snake): number => {
  const theta = Math.atan2(s.y, s.x);
  const inward = 0.45;
  return Math.atan2(Math.sin(theta + Math.PI / 2) + Math.sin(theta + Math.PI) * inward, Math.cos(theta + Math.PI / 2) + Math.cos(theta + Math.PI) * inward);
};
/** Decide what a bot does for the next few ticks: set its heading, boost and lunge wishes. */
export const think = (w: World, s: Snake): void => {
  s.wantBoost = false;
  s.wantLunge = false;
  const threat = nearestThreat(w, s);
  const allowPlayer = w.rng.chance(aggression(w));
  let desired: number;
  let target: Snake | null = null;

  if (threat && threat.d < 230) {
    desired = Math.atan2(s.y - threat.snake.y, s.x - threat.snake.x);
    s.wantBoost = s.mass > START_MASS + 4 && threat.d < 150;
  } else if (s.personality === 'ambusher' && w.rng.chance(0.45)) {
    const prey = preyFor(w, s, allowPlayer);
    target = prey;
    desired = prey ? attack(s, prey) : (bestOrbAngle(w, s) ?? s.angle);
  } else if (s.personality === 'hunter') {
    const big = biggestOther(w, s, allowPlayer);
    target = big;
    desired = big ? attack(s, big, true) : (bestOrbAngle(w, s) ?? s.angle);
  } else {
    const orb = bestOrbAngle(w, s);
    desired = orb ?? s.angle + w.rng.range(-0.6, 0.6);
    if (orb !== null && s.mass > START_MASS + 12 && w.rng.chance(0.12)) s.wantBoost = true;
  }

  const edge = w.round.wallR - 170 * w.mods.speed;
  if (Math.hypot(s.x, s.y) > edge) desired = w.round.suddenDeath ? ringAngle(s) : Math.atan2(-s.y, -s.x);
  // Sloppier bots sometimes skip the safety check for one decision: that is how they die.
  const careless = w.rng.chance((1 - s.skill) * TUNING.bots.carelessRate);
  const aimed = careless ? { heading: desired, clear: Infinity } : steer(w, s, desired, s.wantBoost, target);
  // A boost or lunge only makes sense if the bot is really going where it wanted, along a clear path.
  if (Math.abs(angleDiff(aimed.heading, desired)) > 0.25) {
    s.wantBoost = false;
    s.wantLunge = false;
  }
  if (s.wantLunge && !lungeIsSafe(w, s)) s.wantLunge = false;
  s.aim = aimed.heading + w.rng.range(-1, 1) * 0.12 * (1 - s.skill);
};
