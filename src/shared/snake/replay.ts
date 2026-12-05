import { DT, MAX_MASS } from './constants.ts';

/**
 * A recorded run: where your head was ten times a second, and how long you were.
 * Each sample is three Int16 numbers: x, y, and mass x 10 (0 means you were dead then).
 * The whole run is sent as one base64 string, about 14 KB for a full 3-minute round.
 */
export const SAMPLE_TICKS = 6;
export const SAMPLE_RATE = 1 / (SAMPLE_TICKS * DT);
export const MAX_SAMPLES = 1900;
const LIMIT_XY = 1100;
/** Fastest a head can move between two samples: a lunge on Turbo Day, plus slack. */
const MAX_STEP = 90;

export type Path = Int16Array;

const toBase64 = (bytes: Uint8Array): string => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 4096) bin += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(bin);
};

export const encodePath = (samples: readonly number[]): string => {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  samples.forEach((v, i) => view.setInt16(i * 2, Math.max(-32768, Math.min(32767, Math.round(v))), true));
  return toBase64(bytes);
};

/** Read a path from the wire. Returns null for anything malformed. */
export const decodePath = (raw: unknown): Path | null => {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_SAMPLES * 8 + 16) return null;
  let bin: string;
  try {
    bin = atob(raw);
  } catch {
    return null;
  }
  if (bin.length % 6 !== 0 || bin.length === 0 || bin.length / 6 > MAX_SAMPLES) return null;
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const out = new Int16Array(bin.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true);
  return out;
};

export const sampleCount = (p: Path): number => Math.floor(p.length / 3);

/** Why a path cannot be a real run, or null if it looks fine. */
export const pathProblem = (p: Path, activeSeconds: number): string | null => {
  const n = sampleCount(p);
  if (n < 2) return 'too short';
  // About ten samples per active second, give or take a few.
  if (Math.abs(n / SAMPLE_RATE - activeSeconds) > 3) return 'wrong length';
  let alive = 0;
  let px = 0;
  let py = 0;
  let pAlive = false;
  for (let i = 0; i < n; i++) {
    const x = p[i * 3] ?? 0;
    const y = p[i * 3 + 1] ?? 0;
    const m = p[i * 3 + 2] ?? 0;
    if (Math.abs(x) > LIMIT_XY || Math.abs(y) > LIMIT_XY || m < 0 || m > MAX_MASS * 10) return 'out of range';
    if (m > 0) {
      alive++;
      if (pAlive && Math.hypot(x - px, y - py) > MAX_STEP) return 'too fast';
      pAlive = true;
    } else {
      pAlive = false;
    }
    px = x;
    py = y;
  }
  return alive === 0 ? 'never alive' : null;
};

export type Pose = { x: number; y: number; angle: number; mass: number };

/**
 * Where the recorded snake is at `seconds` into the round. Null when it is dead then, or the run has ended
 * (`ended` is true once the clock is past the last sample).
 */
export const poseAt = (p: Path, seconds: number): { pose: Pose | null; ended: boolean } => {
  const n = sampleCount(p);
  const f = seconds * SAMPLE_RATE;
  const i = Math.floor(f);
  if (i >= n - 1) return { pose: null, ended: true };
  const k = f - i;
  const m0 = p[i * 3 + 2] ?? 0;
  const m1 = p[(i + 1) * 3 + 2] ?? 0;
  if (m0 <= 0 || m1 <= 0) return { pose: null, ended: false };
  const x0 = p[i * 3] ?? 0;
  const y0 = p[i * 3 + 1] ?? 0;
  const x1 = p[(i + 1) * 3] ?? 0;
  const y1 = p[(i + 1) * 3 + 1] ?? 0;
  const moving = Math.hypot(x1 - x0, y1 - y0) > 0.5;
  return {
    pose: { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, angle: moving ? Math.atan2(y1 - y0, x1 - x0) : 0, mass: (m0 + (m1 - m0) * k) / 10 },
    ended: false,
  };
};

/** Collects one sample every 6 ticks while a round is played. */
export class PathRecorder {
  private readonly samples: number[] = [];

  reset(): void {
    this.samples.length = 0;
  }

  /** Call once per sim tick. `head` is null while you are dead (mass 0 is recorded). */
  tick(tick: number, head: { x: number; y: number; mass: number } | null): void {
    if (tick % SAMPLE_TICKS !== 0 || this.samples.length >= MAX_SAMPLES * 3) return;
    const last = this.samples.length >= 3 ? { x: this.samples[this.samples.length - 3] ?? 0, y: this.samples[this.samples.length - 2] ?? 0 } : { x: 0, y: 0 };
    if (head) this.samples.push(Math.round(head.x), Math.round(head.y), Math.max(1, Math.round(head.mass * 10)));
    else this.samples.push(last.x, last.y, 0);
  }

  encode(): string {
    return encodePath(this.samples);
  }

  get count(): number {
    return Math.floor(this.samples.length / 3);
  }
}
