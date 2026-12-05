/**
 * The decisions behind the sound engine that need no audio hardware, so they can be tested: how many sounds may play at
 * once, how fast orb blips may repeat, and which moments of the round clock get a sound.
 */

/** Allows at most `max` sounds at the same time. Anything over the cap is simply not played. */
export class VoiceLimiter {
  private ends: number[] = [];
  private holds = 0;
  private readonly max: number;

  constructor(max: number) {
    this.max = max;
  }

  /** Ask to play a sound that lasts `seconds`. Returns false when too many are already playing. */
  claim(now: number, seconds: number): boolean {
    this.ends = this.ends.filter((t) => t > now);
    if (this.ends.length + this.holds >= this.max) return false;
    this.ends.push(now + seconds);
    return true;
  }

  /** A sound with no fixed length (the boost hum). Returns false when full. */
  hold(now: number): boolean {
    this.ends = this.ends.filter((t) => t > now);
    if (this.ends.length + this.holds >= this.max) return false;
    this.holds++;
    return true;
  }

  release(): void {
    this.holds = Math.max(0, this.holds - 1);
  }

  get active(): number {
    return this.ends.length + this.holds;
  }
}

/**
 * Orb pickups: at most `perSecond` blips a second, and each pickup soon after the last climbs a semitone (up to
 * `maxSteps`), then the pitch falls back to the start once things go quiet.
 */
export class OrbCombo {
  private last = -Infinity;
  private lastPlayed = -Infinity;
  private step = 0;
  private readonly perSecond: number;
  private readonly windowSeconds: number;
  private readonly maxSteps: number;

  constructor(perSecond: number, windowSeconds: number, maxSteps: number) {
    this.perSecond = perSecond;
    this.windowSeconds = windowSeconds;
    this.maxSteps = maxSteps;
  }

  /** Returns the semitone step to play, or null if this pickup should stay silent. */
  pickup(now: number): number | null {
    this.step = now - this.last <= this.windowSeconds ? Math.min(this.maxSteps, this.step + 1) : 0;
    this.last = now;
    if (now - this.lastPlayed < 1 / this.perSecond) return null;
    this.lastPlayed = now;
    return this.step;
  }
}

export type ClockCue = 'pulse' | 'tick';

/**
 * Sounds for the round clock between two readings (seconds since the round began): a deep pulse when 1:00 and 2:00 have
 * passed, and a soft tick for each of the last 10 seconds. Short rounds (a test with `?round=30`) skip the pulses.
 */
export const clockCues = (prev: number, now: number, total: number): ClockCue[] => {
  const out: ClockCue[] = [];
  const crossed = (at: number): boolean => prev < at && now >= at;
  for (const at of [60, 120]) if (at < total - 10 && crossed(at)) out.push('pulse');
  for (let k = 10; k >= 1; k--) if (crossed(total - k)) out.push('tick');
  return out;
};
