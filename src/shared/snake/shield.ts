import { DT } from './constants.ts';
import { TUNING } from './tuning.ts';
import type { Snake, World } from './types.ts';
import { findShieldSpot } from './world.ts';

/** True while a snake phases through bodies both ways (the shield itself, not its slide-out grace). */
export const isShielded = (s: Snake): boolean => s.shieldLeft > 0;

/** True while a snake still ignores body hits: the shield itself, or its short grace to slide clear once it ends. */
export const passesThroughBodies = (s: Snake): boolean => s.shieldLeft > 0 || s.shieldGraceLeft > 0;

/** True in the last rapidFlickerSeconds of an active shield: the HUD pill and the bubble border should flicker fast. */
export const shieldRapidFlicker = (s: Snake): boolean => s.shieldLeft > 0 && s.shieldLeft < TUNING.shield.rapidFlickerSeconds;

/** Put one shield pickup on the field, if none is out and none is due yet. In Sudden Death only the centre one (see beginSuddenDeath). */
const maintainPickup = (w: World): void => {
  const r = w.round;
  if (r.suddenDeath) {
    if (!r.suddenDeathBegun) beginSuddenDeath(w);
    return;
  }
  if (r.shield || r.t < r.shieldRespawnAt) return;
  r.shield = findShieldSpot(w);
};

/**
 * A head close enough to the pickup activates it at once: the shield starts (longer for the player than for a bot),
 * the pickup is gone. No new one is due until respawnSeconds after this shield itself ends (see endShield): while
 * it is in play the field holds nothing, however long that is.
 */
const collectPickup = (w: World): void => {
  const z = w.round.shield;
  if (!z) return;
  for (const s of w.snakes) {
    if (!s.alive) continue;
    if (Math.hypot(s.x - z.x, s.y - z.y) > s.r + TUNING.shield.reach) continue;
    const seconds = s.id === w.playerId ? TUNING.shield.playerSeconds : TUNING.shield.botSeconds;
    s.shieldLeft = seconds;
    s.shieldTotal = seconds;
    s.shieldGraceLeft = 0;
    w.round.shield = null;
    w.round.shieldRespawnAt = Infinity;
    w.events.push({ kind: 'shield-up', snakeId: s.id });
    return;
  }
};

/** Count a shield down, start its slide-out grace when it ends, and schedule the next pickup for respawnSeconds after. */
const endShield = (w: World, s: Snake): void => {
  s.shieldLeft = 0;
  s.shieldGraceLeft = TUNING.shield.graceSeconds;
  w.round.shieldRespawnAt = w.round.t + TUNING.shield.respawnSeconds;
  w.events.push({ kind: 'shield-down', snakeId: s.id, x: s.x, y: s.y });
};

/**
 * The moment Sudden Death starts: every active shield ends (with its slide-out grace), a pickup left over from just
 * before is cleared, and, if TUNING.shield.suddenDeathCentre is on, one fresh pickup is placed at the arena centre.
 * It is the only one: no other pickup appears for the rest of the round. A shield taken from it runs its full time.
 */
const beginSuddenDeath = (w: World): void => {
  const r = w.round;
  r.suddenDeathBegun = true;
  for (const s of w.snakes) if (s.alive && s.shieldLeft > 0) endShield(w, s);
  r.shield = TUNING.shield.suddenDeathCentre ? { x: 0, y: 0 } : null;
  r.shieldRespawnAt = Infinity;
};

/** Count a shield down. (Sudden Death ending active shields happens once, in beginSuddenDeath.) */
const tickSnakeShield = (w: World, s: Snake): void => {
  if (s.shieldLeft > 0) {
    s.shieldLeft = Math.max(0, s.shieldLeft - DT);
    if (s.shieldLeft === 0) endShield(w, s);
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
