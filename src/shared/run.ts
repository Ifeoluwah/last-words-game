import { DT } from './sim/types.ts';
import type { LevelConfig } from './types.ts';

/** Ghost paths are sampled 10 times a second: every 6 fixed ticks. */
export const SAMPLE_EVERY_TICKS = 6;
export const SAMPLE_HZ = 1 / (SAMPLE_EVERY_TICKS * DT);
/** Hard cap on a recorded path: three minutes. */
export const MAX_SAMPLES = 1800;
/** No honest player moves further than this between two samples (a dash is about 60 px, a fall about 90). */
export const MAX_STEP_PX = 160;
export const GHOSTS_PER_BOARD = 10;
export const GHOSTS_IN_RACE = 9;

export type Sample = readonly [x: number, y: number];

/** How a run ended, for ranking. `height` is metres above the spawn. */
export type RunResult = { finished: boolean; ticks: number; height: number };

/** Metres above the spawn for a feet position. */
export const heightOf = (level: LevelConfig, feetY: number): number =>
  Math.max(0, Math.round((level.spawn.y - feetY) / 10));

export const bestHeight = (level: LevelConfig, path: readonly Sample[]): number =>
  path.reduce((best, [, y]) => Math.max(best, heightOf(level, y)), 0);

/**
 * Better runs are positive. A finished run beats an unfinished one; finished runs are faster = better;
 * unfinished runs are higher = better, with survival time as the tie-break.
 */
export const compareRuns = (a: RunResult, b: RunResult): number => {
  if (a.finished !== b.finished) return a.finished ? 1 : -1;
  if (a.finished) return b.ticks - a.ticks;
  return a.height - b.height || a.ticks - b.ticks;
};

/** Sorted-set score with the same ordering as `compareRuns` (higher is better). */
export const runScore = (r: RunResult): number =>
  r.finished ? 10_000_000 + (1_000_000 - Math.min(1_000_000, r.ticks)) : r.height * 1000 + Math.min(999, Math.floor(r.ticks / 60));

// --- compact path codec: base64 of little-endian Uint16 pairs (x, y) -----------------------------------------

export const encodePath = (path: readonly Sample[]): string => {
  const bytes = new Uint8Array(path.length * 4);
  const view = new DataView(bytes.buffer);
  path.forEach(([x, y], i) => {
    view.setUint16(i * 4, Math.max(0, Math.min(65535, Math.round(x))), true);
    view.setUint16(i * 4 + 2, Math.max(0, Math.min(65535, Math.round(y))), true);
  });
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

/** Returns null for anything that is not a well-formed path within the length cap. */
export const decodePath = (text: unknown): Sample[] | null => {
  if (typeof text !== 'string' || text.length === 0 || text.length > MAX_SAMPLES * 6 + 8) return null;
  let bin: string;
  try {
    bin = atob(text);
  } catch {
    return null;
  }
  if (bin.length % 4 !== 0 || bin.length / 4 > MAX_SAMPLES) return null;
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const out: Sample[] = [];
  for (let i = 0; i < bytes.length; i += 4) out.push([view.getUint16(i, true), view.getUint16(i + 2, true)]);
  return out;
};

/** Is this a plausible run for this level? Used by the server before storing a path. */
export const pathProblem = (level: LevelConfig, path: readonly Sample[], ticks: number): string | null => {
  if (path.length < 2) return 'too short';
  if (Math.abs(ticks - (path.length - 1) * SAMPLE_EVERY_TICKS) > SAMPLE_EVERY_TICKS) return 'length does not match time';
  const first = path[0];
  if (!first || Math.abs(first[0] - level.spawn.x) > 40 || Math.abs(first[1] - level.spawn.y) > 40) return 'does not start at the spawn';
  let prev = first;
  for (const p of path) {
    if (p[0] > level.width || p[1] > level.height) return 'outside the level';
    if (Math.hypot(p[0] - prev[0], p[1] - prev[1]) > MAX_STEP_PX) return 'moves too fast';
    prev = p;
  }
  return null;
};

/** Does the last sample sit at the exit? Only then may a run claim to have finished. */
export const reachesGoal = (level: LevelConfig, path: readonly Sample[]): boolean => {
  const last = path[path.length - 1];
  if (!last) return false;
  const gx = level.goal.x + level.goal.w / 2;
  const gy = level.goal.y + level.goal.h;
  return Math.abs(last[0] - gx) <= 70 && Math.abs(last[1] - gy) <= 70;
};

/** Where a path is at a (fractional) tick: linear interpolation between samples. */
export const pathAt = (path: readonly Sample[], tick: number): { x: number; y: number; ended: boolean } => {
  const f = Math.max(0, tick) / SAMPLE_EVERY_TICKS;
  const i = Math.floor(f);
  const a = path[Math.min(i, path.length - 1)];
  const b = path[Math.min(i + 1, path.length - 1)];
  if (!a || !b) return { x: 0, y: 0, ended: true };
  const t = f - i;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ended: f >= path.length - 1 };
};
