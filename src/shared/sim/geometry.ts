import type { MovingPlatform, Rect } from '../types.ts';
import { DT } from './types.ts';

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export const inset = (r: Rect, d: number): Rect => ({
  x: r.x + d,
  y: r.y + d,
  w: Math.max(1, r.w - d * 2),
  h: Math.max(1, r.h - d * 2),
});

/** Moving platform rect at a given tick: ping-pong between start and target at constant speed. */
export const platformAt = (mp: MovingPlatform, tick: number): Rect => {
  const dx = mp.toX - mp.x;
  const dy = mp.toY - mp.y;
  const len = Math.hypot(dx, dy);
  if (len === 0 || mp.speed <= 0) return { x: mp.x, y: mp.y, w: mp.w, h: mp.h };
  const travelled = (tick * DT * mp.speed) % (2 * len);
  const d = travelled > len ? 2 * len - travelled : travelled;
  const f = d / len;
  return { x: mp.x + dx * f, y: mp.y + dy * f, w: mp.w, h: mp.h };
};
