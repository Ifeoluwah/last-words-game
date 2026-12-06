import { BASE_SPEED, DT, SPAWN_ZONE, START_MASS, TURN_RATE } from './constants.ts';
import { angleDiff, wrapAngle } from './geom.ts';
import { TUNING } from './tuning.ts';
import type { PlayerInput, World } from './types.ts';
import { getSnake, reviveAt } from './world.ts';

/** Bring the player back where the ghost is, at a share of the length they died with, protected for a moment. */
const revive = (w: World): void => {
  const g = w.ghost;
  if (!g) return;
  const s = getSnake(w, g.snakeId);
  w.ghost = null;
  if (!s) return;
  // Never come back at the wall: if the ghost ended up out there, you return nearer the middle, facing it.
  const zone = w.round.wallR * SPAWN_ZONE;
  const far = Math.hypot(g.x, g.y);
  const out = far > zone;
  const x = out ? (g.x * zone) / far : g.x;
  const y = out ? (g.y * zone) / far : g.y;
  reviveAt(w, s, x, y, out ? Math.atan2(-y, -x) : g.angle, Math.max(START_MASS, g.mass * TUNING.reclaim.reviveMassFraction));
  // Whatever is left of the old orbs is ordinary loot from now on.
  for (const o of w.orbs) if (o.owner === g.snakeId) delete o.owner;
  w.events.push({ kind: 'revive', x, y });
};

/**
 * After the player dies, a fast see-through ghost steers around for a few seconds. It cannot be hurt and cannot hurt.
 * Touching its own death orbs reclaims them; reclaim enough in time and the player revives on the spot.
 * Bots can eat those orbs too, and if too few are left the attempt fails early.
 */
export const updateGhost = (w: World, input: PlayerInput | undefined): void => {
  const g = w.ghost;
  if (!g || g.hold) return;
  const R = TUNING.reclaim;
  if (input?.aim !== undefined) g.aim = input.aim;
  else if (input?.turn) g.aim = g.angle + input.turn * 1.2;

  const rate = TURN_RATE * R.turnMul * DT;
  g.angle = wrapAngle(g.angle + Math.max(-rate, Math.min(rate, angleDiff(g.angle, g.aim))));
  const speed = BASE_SPEED * R.speedMul * w.mods.speed;
  g.x += Math.cos(g.angle) * speed * DT;
  g.y += Math.sin(g.angle) * speed * DT;
  const limit = w.round.wallR - 14;
  const d = Math.hypot(g.x, g.y);
  if (d > limit) {
    g.x *= limit / d;
    g.y *= limit / d;
  }
  g.left -= DT;

  let remaining = 0;
  for (let i = w.orbs.length - 1; i >= 0; i--) {
    const o = w.orbs[i];
    if (!o || o.owner !== g.snakeId) continue;
    const dx = g.x - o.x;
    const dy = g.y - o.y;
    const dist = Math.hypot(dx, dy);
    if (dist < R.reachRadius) {
      g.got += o.v;
      const last = w.orbs.pop();
      if (last && last !== o) w.orbs[i] = last;
      continue;
    }
    remaining += o.v;
    if (dist < R.magnetRadius) {
      o.x += (dx / dist) * R.pullSpeed * DT;
      o.y += (dy / dist) * R.pullSpeed * DT;
    }
  }

  if (g.got >= g.need) {
    revive(w);
  } else if (g.left <= 0 || g.got + remaining < g.need) {
    w.ghost = null;
    // A failed reclaim costs a life. (A saved one, above, costs nothing.)
    w.lives = Math.max(0, w.lives - 1);
    w.events.push({ kind: 'reclaim-failed', lives: w.lives });
  }
};
