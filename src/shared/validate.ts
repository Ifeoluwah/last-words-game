import { CAUSES, MAX_ECHO_POINTS } from './types.ts';
import type { Cause, EchoPoint } from './types.ts';

type Bounds = { width: number; height: number };

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const isFiniteNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

export const isInBounds = (b: Bounds, x: unknown, y: unknown): x is number =>
  isFiniteNumber(x) && isFiniteNumber(y) && x >= 0 && x <= b.width && y >= 0 && y <= b.height;

export const parseCause = (v: unknown): Cause | null =>
  CAUSES.find((c) => c === v) ?? null;

/** Returns the cleaned echo, `undefined` when absent, or `null` when invalid. */
export const parseEcho = (b: Bounds, v: unknown): EchoPoint[] | undefined | null => {
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v) || v.length > MAX_ECHO_POINTS) return null;
  const out: EchoPoint[] = [];
  for (const p of v) {
    if (!Array.isArray(p) || p.length !== 2) return null;
    const [x, y] = p;
    if (!isInBounds(b, x, y) || !isFiniteNumber(y)) return null;
    out.push([Math.round(x), Math.round(y)]);
  }
  return out.length > 0 ? out : undefined;
};
