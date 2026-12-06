import { DT } from './constants.ts';
import { TUNING } from './tuning.ts';
import type { Firefly, World } from './types.ts';
import { clampMass, findFireflySpot } from './world.ts';

/** Seconds left before a firefly fades away on its own, old age. */
export const fireflyLeft = (w: World, f: Firefly): number => Math.max(0, TUNING.firefly.lifeSeconds - (w.round.t - f.bornAt));

/** True in the last stretch of its life, where it flickers to warn it is about to go. */
export const fireflyFlickering = (w: World, f: Firefly): boolean => fireflyLeft(w, f) < TUNING.firefly.flickerSeconds;

/** Drift a firefly along its own slowly-wandering heading. It never flees and never chases: just ambles. */
const driftFirefly = (w: World, f: Firefly): void => {
  f.angle += w.rng.range(-1, 1) * TUNING.firefly.wander * DT;
  f.x += Math.cos(f.angle) * TUNING.firefly.driftSpeed * DT;
  f.y += Math.sin(f.angle) * TUNING.firefly.driftSpeed * DT;
  const limit = w.round.wallR - 20;
  const d = Math.hypot(f.x, f.y);
  if (d > limit) {
    // Turn back toward the middle rather than hugging (or crossing) the wall.
    f.angle = Math.atan2(-f.y, -f.x) + w.rng.range(-0.4, 0.4);
  }
};

/** A head close enough catches it at once: +growth length, gone, and a new one is due after respawnSeconds. */
const collectFireflies = (w: World): void => {
  for (let i = w.fireflies.length - 1; i >= 0; i--) {
    const f = w.fireflies[i];
    if (!f) continue;
    let caught = false;
    for (const s of w.snakes) {
      if (!s.alive) continue;
      if (Math.hypot(s.x - f.x, s.y - f.y) > s.r + TUNING.firefly.reach) continue;
      s.mass = clampMass(s.mass + TUNING.firefly.growth);
      s.peak = Math.max(s.peak, s.mass);
      w.events.push({ kind: 'firefly', snakeId: s.id, x: f.x, y: f.y });
      caught = true;
      break;
    }
    if (caught || fireflyLeft(w, f) <= 0) {
      const last = w.fireflies.pop();
      if (last && last !== f) w.fireflies[i] = last;
      w.fireflyRespawnAt = w.round.t + TUNING.firefly.respawnSeconds;
    }
  }
};

/** Keep the field topped up to `TUNING.firefly.count`, with a short pause after each one goes before its replacement appears. */
const maintainFireflies = (w: World): void => {
  if (w.fireflies.length >= TUNING.firefly.count || w.round.t < w.fireflyRespawnAt) return;
  const p = findFireflySpot(w);
  w.fireflies.push({ id: w.nextId++, x: p.x, y: p.y, angle: w.rng.range(0, Math.PI * 2), bornAt: w.round.t });
};

/** Advance every firefly on the field by one tick: drift, catch, fade, and keep the count topped up. */
export const stepFireflies = (w: World): void => {
  for (const f of w.fireflies) driftFirefly(w, f);
  collectFireflies(w);
  maintainFireflies(w);
};
