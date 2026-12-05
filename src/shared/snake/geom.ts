import type { World } from './types.ts';

export const wrapAngle = (a: number): number => {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
};

/** Signed shortest turn from one heading to another. */
export const angleDiff = (from: number, to: number): number => wrapAngle(to - from);

export const inHotZone = (w: World, x: number, y: number): boolean => {
  const h = w.round.hot;
  return h !== null && Math.hypot(x - h.x, y - h.y) < h.r;
};
