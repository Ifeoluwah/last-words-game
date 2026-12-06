import { DT } from './constants.ts';
import { TUNING } from './tuning.ts';
import type { Snake, World } from './types.ts';
import { findShieldSpot } from './world.ts';

/** True while a snake phases through bodies both ways (the shield itself, not its slide-out grace). */
export const isShielded = (s: Snake): boolean => s.shieldLeft > 0;

/** True while a snake still ignores body hits: the shield itself, or its short grace to slide clear once it ends. */
export const passesThroughBodies = (s: Snake): boolean => s.shieldLeft > 0 || s.shieldGraceLeft > 0;

/** Put one shield pickup on the field, if none is out and none is due yet. None is ever out during Sudden Death: one left over from just before it clears too. */
const maintainPickup = (w: World): void => {
  const r = w.round;
  if (r.suddenDeath) {
    r.shield = null;
    return;
  }
  if (r.shield || r.t < r.shieldRespawnAt) return;
  r.shield = findShieldSpot(w);
};

/** A head close enough to the pickup activates it at once: the shield starts, the pickup is gone until it respawns. */
const collectPickup = (w: World): void => {
  const z = w.round.shield;
  if (!z) return;
  for (const s of w.snakes) {
    if (!s.alive) continue;
    if (Math.hypot(s.x - z.x, s.y - z.y) > s.r + TUNING.shield.reach) continue;
    s.shieldLeft = TUNING.shield.seconds;
    s.shieldGraceLeft = 0;
    w.round.shield = null;
    w.round.shieldRespawnAt = w.round.t + TUNING.shield.respawnSeconds;
    w.events.push({ kind: 'shield-up', snakeId: s.id });
    return;
  }
};

/** Count a shield down, start its slide-out grace when it ends, and end any active shield the moment Sudden Death begins. */
const tickSnakeShield = (w: World, s: Snake): void => {
  if (w.round.suddenDeath && s.shieldLeft > 0) {
    s.shieldLeft = 0;
    s.shieldGraceLeft = TUNING.shield.graceSeconds;
    w.events.push({ kind: 'shield-down', snakeId: s.id });
    return;
  }
  if (s.shieldLeft > 0) {
    s.shieldLeft = Math.max(0, s.shieldLeft - DT);
    if (s.shieldLeft === 0) {
      s.shieldGraceLeft = TUNING.shield.graceSeconds;
      w.events.push({ kind: 'shield-down', snakeId: s.id });
    }
    return;
  }
  if (s.shieldGraceLeft > 0) s.shieldGraceLeft = Math.max(0, s.shieldGraceLeft - DT);
};

/** Advance the shield pickup and every snake's shield state by one tick. */
export const stepShield = (w: World): void => {
  maintainPickup(w);
  collectPickup(w);
  for (const s of w.snakes) if (s.alive) tickSnakeShield(w, s);
};
