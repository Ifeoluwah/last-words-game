import { ROUND_SECONDS } from './constants.ts';

/** A round score: the biggest you got, plus 10 per kill and 5 per tail snip. */
export const roundScore = (peakMass: number, kills: number, snips: number): number =>
  Math.round(peakMass + kills * 10 + snips * 5);

/**
 * The most a 3-minute round can plausibly score. The server rejects anything above this.
 * Generous on purpose: a 900-mass cap, a kill every 2 seconds, a snip every 3.
 */
export const MAX_PLAUSIBLE_SCORE = roundScore(900, ROUND_SECONDS / 2, ROUND_SECONDS / 3);

export const formatClock = (seconds: number): string => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
