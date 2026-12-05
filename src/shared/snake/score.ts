import { ROUND_SECONDS } from './constants.ts';
import { TUNING } from './tuning.ts';
import type { Snake } from './types.ts';

/** A round score: the biggest you got, plus 10 per kill and 5 per tail snip. */
export const roundScore = (peakMass: number, kills: number, snips: number, snipPoints = 5): number =>
  Math.round(peakMass + kills * 10 + snips * snipPoints);

/** Bonus for surviving to 0:00: so much per life still left. Zero if you are not alive at the end. */
export const survivorBonus = (survived: boolean, lives: number): number =>
  survived ? Math.max(0, Math.min(TUNING.lives.perRound, Math.floor(lives))) * TUNING.lives.survivorBonus : 0;

/** Everything that adds to a round score beyond kills, snips and length. */
export type Bonuses = { survived: boolean; lives: number; bounty: number; revenge: number; /** Team War: snakes eaten from the other team. */ rival: number };

export const bonusPoints = (b: Bonuses): number =>
  survivorBonus(b.survived, b.lives) + Math.max(0, b.bounty) * TUNING.bonus.bounty + Math.max(0, b.revenge) * TUNING.bonus.revenge + Math.max(0, b.rival) * TUNING.team.rivalKo;
/** The rival-KO share of a score, which the plausibility cap does not include (it is limited by the kill count instead). */
export const rivalPoints = (rival: number): number => Math.max(0, rival) * TUNING.team.rivalKo;
/** Team War: every point counts extra while your team trails. */
export const teamWarScore = (score: number, underdog: boolean): number => Math.round(underdog ? score * (1 + TUNING.team.underdogBonus) : score);

/**
 * The most a 3-minute round can plausibly score. The server rejects anything above this.
 * Generous on purpose: a 900-mass cap, a kill every 2 seconds, a snip every 3.
 */
const capFor = (t: number): number =>
  roundScore(900, t / 2, t / 3, 10) +
  survivorBonus(true, TUNING.lives.perRound) +
  Math.round((t / 2) * Math.max(TUNING.bonus.bounty, TUNING.bonus.revenge));

export const MAX_PLAUSIBLE_SCORE = capFor(ROUND_SECONDS);

/** The most a run of this many ACTIVE seconds can score. Active time is sim time, so it does not grow while paused. */
export const maxScoreFor = (activeSeconds: number): number => {
  const t = Math.max(0, Math.min(activeSeconds, ROUND_SECONDS));
  return capFor(t);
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
