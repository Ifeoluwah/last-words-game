import type { Snake, World } from './types.ts';
import { getSnake } from './world.ts';

/**
 * Who killed you last, so you can hunt them down on your next life. It can be a ghost snake (known by its snake id) or a
 * live player (known by their slot in the room, because their snake object is rebuilt if they rejoin).
 */
export type Revenge = { id: number | null; pid: number | null };

export const noRevenge = (): Revenge => ({ id: null, pid: null });

export type DeathOutcome =
  /** You were killed by a ghost or a live player: they are now your revenge target. */
  | { kind: 'new-target'; killer: Snake }
  /** You killed your revenge target. */
  | { kind: 'revenge'; victim: Snake }
  /** You killed a ghost whose owner posted their run. */
  | { kind: 'bounty'; victim: Snake }
  | { kind: 'none' };

const isTarget = (r: Revenge, s: Snake): boolean => (r.id !== null && s.id === r.id) || (r.pid !== null && s.live?.pid === r.pid);

/** The revenge target if they are in the arena right now. */
export const revengeSnake = (w: World, r: Revenge): Snake | undefined => w.snakes.find((s) => s.alive && isTarget(r, s));

/** Look at one death and say what it means for revenge and bounty. Updates `r`. A revenge kill is never also a bounty kill. */
export const judgeDeath = (w: World, r: Revenge, victimId: number, killerId: number | null): DeathOutcome => {
  const victim = getSnake(w, victimId);
  const killer = getSnake(w, killerId);
  if (!victim) return { kind: 'none' };
  if (victim.id === w.playerId && killer && (killer.replay || killer.live)) {
    r.id = killer.replay ? killer.id : null;
    r.pid = killer.live ? killer.live.pid : null;
    return { kind: 'new-target', killer };
  }
  if (killer?.id === w.playerId && (victim.replay || victim.live)) {
    if (isTarget(r, victim)) {
      r.id = null;
      r.pid = null;
      return { kind: 'revenge', victim };
    }
    if (victim.replay?.bounty) return { kind: 'bounty', victim };
  }
  return { kind: 'none' };
};
