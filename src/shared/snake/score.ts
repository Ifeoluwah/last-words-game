import { ROUND_SECONDS } from './constants.ts';
import { TUNING } from './tuning.ts';
import type { Snake } from './types.ts';

/** A round score: the biggest you got, plus 10 per kill and 5 per tail snip. */
export const roundScore = (peakMass: number, kills: number, snips: number, snipPoints = 5): number =>
  Math.round(peakMass + kills * 10 + snips * snipPoints);

/** Bonus for surviving to 0:00: so much per life still left. Zero if you are not alive at the end. */
export const survivorBonus = (survived: boolean, lives: number): number =>
  survived ? Math.max(0, Math.min(TUNING.lives.perRound, Math.floor(lives))) * TUNING.lives.survivorBonus : 0;

/**
 * The most a 3-minute round can plausibly score. The server rejects anything above this.
 * Generous on purpose: a 900-mass cap, a kill every 2 seconds, a snip every 3.
 */
export const MAX_PLAUSIBLE_SCORE = roundScore(900, ROUND_SECONDS / 2, ROUND_SECONDS / 3, 10) + survivorBonus(true, TUNING.lives.perRound);

/** The most a run of this many ACTIVE seconds can score. Active time is sim time, so it does not grow while paused. */
export const maxScoreFor = (activeSeconds: number): number => {
  const t = Math.max(0, Math.min(activeSeconds, ROUND_SECONDS));
  return roundScore(900, t / 2, t / 3, 10) + survivorBonus(true, TUNING.lives.perRound);
};

/**
 * Check a submitted run. `activeSeconds` is the sim time the client played, `wallSeconds` is what the server measured
 * between the round start and the submit. Pausing stretches wall time but never active time, so:
 * a run cannot claim more active time than wall time, and its score is capped by active time, not by how long it took.
 */
export const isPlausibleRun = (score: number, activeSeconds: number, wallSeconds: number): boolean =>
  Number.isFinite(score) &&
  Number.isFinite(activeSeconds) &&
  Number.isFinite(wallSeconds) &&
  score >= 0 &&
  activeSeconds >= 0 &&
  activeSeconds <= ROUND_SECONDS + 1 &&
  activeSeconds <= wallSeconds + 2 &&
  score <= maxScoreFor(activeSeconds);

/** Where me finished among all snakes by round score (1 is best). */
export const standing = (snakes: readonly Snake[], me: Snake, snipPoints = 5, bonus = 0): { rank: number; of: number } => {
  const score = (s: Snake): number => roundScore(s.peak, s.kills, s.snips, snipPoints);
  const mine = score(me) + bonus;
  return { rank: snakes.filter((s) => s !== me && score(s) > mine).length + 1, of: snakes.length };
};

export const formatClock = (seconds: number): string => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
