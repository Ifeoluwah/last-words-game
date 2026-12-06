import type { Snake, World } from './types.ts';

/** The edge of the screen starts to glow when your head is this close to the wall (world pixels). */
export const WALL_WARN_DISTANCE = 150;

export type WallWarning = {
  /** 0 just inside the warning distance, 1 at the wall. */
  strength: number;
  /** Which way the wall lies from you: a unit vector, so the glow goes on that edge of the screen. */
  ux: number;
  uy: number;
};

/** How loudly to warn about the wall. Null when you are far from it (or not alive). The wall is round, so "that edge" is outward from the middle. */
export const wallWarning = (w: World, me: Snake | undefined): WallWarning | null => {
  if (!me || !me.alive) return null;
  const d = Math.hypot(me.x, me.y);
  if (d < 1) return null;
  const gap = w.round.wallR - d - me.r;
  if (gap >= WALL_WARN_DISTANCE) return null;
  return { strength: Math.max(0, Math.min(1, 1 - gap / WALL_WARN_DISTANCE)), ux: me.x / d, uy: me.y / d };
};
