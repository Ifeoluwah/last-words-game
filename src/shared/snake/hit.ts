import { HEAD_VISUAL } from './constants.ts';
import { TUNING } from './tuning.ts';
import type { Snake } from './types.ts';

/** How far from its centre a head can touch something. 70% of the drawn head, so grazes are safe. */
export const headReach = (s: Snake): number => s.r * HEAD_VISUAL * TUNING.collision.headHit;

/** Index of the first segment of the tail (the amber fuse). Segments from here to the end are the tail. */
export const tailStart = (s: Snake): number => Math.max(1, s.segCount - Math.max(3, Math.round(s.segCount * TUNING.snip.tailFraction)));

/** How far from a body point it counts as touching: bodies are thinner than they look. */
export const bodyReach = (s: Snake): number => s.r * TUNING.collision.bodyHit;
