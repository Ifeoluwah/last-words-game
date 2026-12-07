import { DT } from './constants.ts';
import { TUNING } from './tuning.ts';
import type { Power, PowerPickup, Snake, World } from './types.ts';
import { findPickupSpot, getSnake } from './world.ts';

/**
 * The Magnet and the Apex Blade: one pickup of each at most on the field, for the player only (bots never take them).
 * Taking one starts its timer; when it ends (or the player dies) the next one is due respawnSeconds later. The blade
 * never appears in Sudden Death, and one that is running ends the moment Sudden Death starts. What they do is in
 * step.ts (the magnet's pull) and combat.ts (the blade's slicing).
 */

export const hasMagnet = (s: Snake): boolean => s.magnetLeft > 0;
export const hasBlade = (s: Snake): boolean => s.bladeLeft > 0;

/** In the last flickerSeconds of a magnet or blade: its look and HUD pill blink. */
export const powerFlickering = (left: number): boolean => left > 0 && left < TUNING.pickups.flickerSeconds;

const pickupOf = (w: World, p: Power): PowerPickup | null => (p === 'magnet' ? w.round.magnet : w.round.blade);
const setPickup = (w: World, p: Power, v: PowerPickup | null): void => {
  if (p === 'magnet') w.round.magnet = v;
  else w.round.blade = v;
};
const respawnAt = (w: World, p: Power): number => (p === 'magnet' ? w.round.magnetRespawnAt : w.round.bladeRespawnAt);
const setRespawnAt = (w: World, p: Power, t: number): void => {
  if (p === 'magnet') w.round.magnetRespawnAt = t;
  else w.round.bladeRespawnAt = t;
};
const tuningOf = (p: Power): { seconds: number; respawnSeconds: number } => (p === 'magnet' ? TUNING.magnet : TUNING.blade);

/** Stop a magnet or blade and schedule the next pickup for respawnSeconds from now. */
const stop = (w: World, s: Snake, p: Power): void => {
  if (p === 'magnet') s.magnetLeft = 0;
  else s.bladeLeft = 0;
  setRespawnAt(w, p, w.round.t + tuningOf(p).respawnSeconds);
  w.events.push({ kind: 'power-down', power: p, snakeId: s.id });
};

/** End a magnet or blade early if it is running (the player died). */
export const endPower = (w: World, s: Snake, p: Power): void => {
  if ((p === 'magnet' ? s.magnetLeft : s.bladeLeft) > 0) stop(w, s, p);
};

/** Only a real round with a player in it gets these: not the title screen's arena, not the training arena. */
const inPlay = (w: World): boolean => w.playerId !== null && !w.forgiving;

const maintain = (w: World, p: Power): void => {
  const z = pickupOf(w, p);
  if (z) {
    // The Sudden Death wall closing in on it: it moves somewhere safe.
    if (Math.hypot(z.x, z.y) > w.round.wallR * (1 - TUNING.pickups.wallSafety)) setPickup(w, p, findPickupSpot(w));
    return;
  }
  if (p === 'blade' && w.round.suddenDeath) return;
  if (w.round.t >= respawnAt(w, p)) setPickup(w, p, findPickupSpot(w));
};

const collect = (w: World, p: Power, me: Snake): void => {
  const z = pickupOf(w, p);
  if (!z || !me.alive || Math.hypot(me.x - z.x, me.y - z.y) > me.r + TUNING.pickups.reach) return;
  const seconds = tuningOf(p).seconds;
  if (p === 'magnet') {
    me.magnetLeft = seconds;
    me.magnetTotal = seconds;
  } else {
    me.bladeLeft = seconds;
    me.bladeTotal = seconds;
  }
  setPickup(w, p, null);
  // Nothing new while this one runs: the next is scheduled when it ends.
  setRespawnAt(w, p, Infinity);
  w.events.push({ kind: 'power-up', power: p, snakeId: me.id });
};

const tick = (w: World, s: Snake): void => {
  if (s.magnetLeft > 0) {
    s.magnetLeft = Math.max(0, s.magnetLeft - DT);
    if (s.magnetLeft === 0) stop(w, s, 'magnet');
  }
  if (s.bladeLeft > 0) {
    // Sudden Death ends a running blade at once.
    s.bladeLeft = w.round.suddenDeath ? 0 : Math.max(0, s.bladeLeft - DT);
    if (s.bladeLeft === 0) stop(w, s, 'blade');
  }
};

/** Advance both pickups and the player's timers by one tick. */
export const stepPowerups = (w: World): void => {
  if (!inPlay(w)) return;
  if (w.round.suddenDeath && w.round.blade) w.round.blade = null;
  maintain(w, 'magnet');
  maintain(w, 'blade');
  const me = getSnake(w, w.playerId);
  if (!me?.alive) return;
  collect(w, 'magnet', me);
  collect(w, 'blade', me);
  tick(w, me);
};
