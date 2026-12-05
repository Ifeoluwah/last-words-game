import type { World } from '../shared/snake/types.ts';

/** Lights Out has no offscreen drawing (it can fail on some GPUs): things simply fade with distance from a light. */
export const LIGHT_RADIUS = 200;
/** How far you can see another snake's body in the dark, and how long it takes to fade out. */
export const SEE_RADIUS = 440;
export const SEE_FADE = 200;

/** The heads that give light: every living snake, and your ghost. */
export const lightsOf = (w: World): { x: number; y: number }[] => {
  const out = w.snakes.filter((s) => s.alive).map((s) => ({ x: s.x, y: s.y }));
  if (w.ghost) out.push({ x: w.ghost.x, y: w.ghost.y });
  return out;
};

/** 0 in the dark, 1 right next to a light. */
export const lit = (lights: readonly { x: number; y: number }[], x: number, y: number): number => {
  let best = 0;
  for (const l of lights) {
    const d = Math.hypot(x - l.x, y - l.y);
    if (d < LIGHT_RADIUS) best = Math.max(best, 1 - d / LIGHT_RADIUS);
  }
  return best;
};

/** How well you can see something at (x, y) from where you are. */
export const seen = (from: { x: number; y: number }, x: number, y: number): number =>
  Math.max(0, Math.min(1, (SEE_RADIUS - Math.hypot(x - from.x, y - from.y)) / SEE_FADE));
