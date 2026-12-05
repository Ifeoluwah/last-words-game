import { ARENA_R } from './snake/constants.ts';

/**
 * Last-words tags reuse the old grave records, which store positive coordinates inside a box. The arena is centred
 * on (0, 0), so positions are shifted by TAG_OFFSET on the way in and back on the way out.
 */
export const TAG_OFFSET = ARENA_R + 100;
export const TAG_BOUNDS = { width: TAG_OFFSET * 2, height: TAG_OFFSET * 2 } as const;

export const toTagCoord = (v: number): number => Math.round(Math.max(-ARENA_R, Math.min(ARENA_R, v)) + TAG_OFFSET);
export const fromTagCoord = (v: number): number => v - TAG_OFFSET;
