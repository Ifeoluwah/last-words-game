import { BASE_SPEED, BOOST_MUL, LUNGE_MUL, TURN_RATE, BOOST_TURN_MUL, lengthFor } from './constants.ts';
import { angleDiff, wrapAngle } from './geom.ts';
import { bodyReach, headReach, tailStart } from './hit.ts';
import { TUNING } from './tuning.ts';
import type { Snake, World } from './types.ts';

/** Would a snake of `s`'s size die standing at (x, y)? Bodies of others and the wall count. */
export const deadly = (w: World, s: Snake, x: number, y: number, pad: number): boolean => {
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

/**
 * Will a snake that flies straight on from where it is now have laid a body across (x, y) within 	 seconds?
 * Other snakes keep moving, so the gap in front of a bot today can be a wall of body a moment later.
 */
const crossed = (w: World, s: Snake, x: number, y: number, t: number, pad: number, skip: Snake | null): boolean => {
  for (const o of w.snakes) {
    if (!o.alive || o === s || o === skip) continue;
    const run = BASE_SPEED * w.mods.speed * t * (o.boosting ? BOOST_MUL : 1);
    if (Math.abs(o.x - x) > run + 80 || Math.abs(o.y - y) > run + 80) continue;
    const ex = Math.cos(o.angle) * run;
    const ey = Math.sin(o.angle) * run;
    const px = x - o.x;
    const py = y - o.y;
    const len2 = ex * ex + ey * ey;
    const u = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * ex + py * ey) / len2));
    const reach = headReach(s) + pad + bodyReach(o);
    if ((px - ex * u) ** 2 + (py - ey * u) ** 2 < reach * reach) return true;
  }
  return false;
};

/** Distance between the points a probe checks along its path. Smaller than a body is wide, so nothing slips between two checks. */
const PROBE_STEP = 10;
/** Extra room kept around bodies, scaled by how fast the bot is going. */
const MARGIN = TUNING.bots.margin;
/** How far along a probe the other snakes' next few moves are considered. */
const FUTURE_LEN = 200;

/**
 * How far (up to `len`) the bot can travel before it would die, if it turns toward `aim` at its real turn rate and speed.
 * This follows the arc the snake will actually fly, not a straight line, so a hard turn that needs room is judged correctly.
 */
export const clearDistance = (w: World, s: Snake, aim: number, len: number, speedMul: number, turnMul: number, prey: Snake | null = null): number => {
  let x = s.x;
  let y = s.y;
  let h = s.angle;
  // The day's speed rule (Turbo Day) makes everyone faster but not quicker to turn, so the arcs get wider.
  const pace = speedMul * w.mods.speed;
  const turnPerStep = ((TURN_RATE * turnMul) / (BASE_SPEED * pace)) * PROBE_STEP;
  for (let d = PROBE_STEP; d <= len; d += PROBE_STEP) {
    const diff = angleDiff(h, aim);
    h = wrapAngle(h + Math.max(-turnPerStep, Math.min(turnPerStep, diff)));
    x += Math.cos(h) * PROBE_STEP;
    y += Math.sin(h) * PROBE_STEP;
    if (deadly(w, s, x, y, MARGIN * pace)) return d - PROBE_STEP;
    // Only look for freshly laid bodies a little way out, where the guess about where they go is still good.
    if (d <= FUTURE_LEN && crossed(w, s, x, y, d / (BASE_SPEED * pace), MARGIN, prey)) return d - PROBE_STEP;
  }
  return len;
};

const OFFSETS = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, Math.PI];

/** How far ahead a bot looks, in pixels: sharper bots, and faster bots, look further. */
export const lookAhead = (w: World, s: Snake, boosting: boolean): number => (170 + 170 * s.skill) * (boosting ? 1.3 : 1) * w.mods.speed;

/**
 * The heading closest to `desired` that stays clear for the whole look-ahead. If none does, the one with the most room,
 * so a trapped bot flies toward open space instead of toward the middle of the map. prey is the snake it is cutting off:
 * that one's path is allowed to cross its own.
 */
export const steer = (w: World, s: Snake, desired: number, boosting: boolean, prey: Snake | null = null): { heading: number; clear: number } => {
  const len = lookAhead(w, s, boosting);
  const speedMul = boosting ? BOOST_MUL : 1;
  const turnMul = boosting ? BOOST_TURN_MUL : 1;
  let best = desired;
  let bestClear = -1;
  for (const off of OFFSETS) {
    const a = desired + off;
    const c = clearDistance(w, s, a, len, speedMul, turnMul, prey);
    if (c >= len) return { heading: a, clear: c };
    if (c > bestClear) {
      bestClear = c;
      best = a;
    }
  }
  return { heading: best, clear: bestClear };
};

/** Is a lunge along the current heading safe? It covers about 120 px in a quarter second with little turning. */
export const lungeIsSafe = (w: World, s: Snake): boolean => clearDistance(w, s, s.angle, 150, LUNGE_MUL, 0.5) >= 150;
