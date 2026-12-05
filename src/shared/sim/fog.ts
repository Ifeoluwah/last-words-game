import type { FogConfig } from '../types.ts';
import { DT } from './types.ts';

/** Distance the fog edge has risen after `tick` fixed steps. Slow at first, then faster, then capped. */
export const fogRise = (fog: FogConfig, tick: number): number => {
  const t = Math.max(0, tick * DT - fog.delay);
  if (t === 0) return 0;
  const tCap = fog.accel > 0 ? Math.max(0, (fog.maxSpeed - fog.speed) / fog.accel) : Number.POSITIVE_INFINITY;
  if (t <= tCap) return fog.speed * t + 0.5 * fog.accel * t * t;
  const atCap = fog.speed * tCap + 0.5 * fog.accel * tCap * tCap;
  return atCap + fog.maxSpeed * (t - tCap);
};

/** World y of the fog's top edge at a tick. Smaller y is higher up. */
export const fogTop = (fog: FogConfig, tick: number): number => fog.startY - fogRise(fog, tick);

/** Current rise speed in px/s. */
export const fogSpeed = (fog: FogConfig, tick: number): number => {
  const t = Math.max(0, tick * DT - fog.delay);
  return t === 0 ? 0 : Math.min(fog.maxSpeed, fog.speed + fog.accel * t);
};
