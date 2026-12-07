import { TUNING } from './tuning.ts';

/**
 * How much the bots go easy on a player who has finished `roundsPlayed` rounds before this one: 1 is the full ease,
 * 0 is normal play. Round n (= roundsPlayed + 1) gets 1 up to TUNING.newPlayer.fullEaseRounds, then steps down
 * evenly to 0 at normalFromRound. Silent: nothing in the game says so.
 */
export const newPlayerEase = (roundsPlayed: number): number => {
  const { fullEaseRounds, normalFromRound } = TUNING.newPlayer;
  const round = Math.max(0, Math.floor(roundsPlayed)) + 1;
  if (round <= fullEaseRounds) return 1;
  if (round >= normalFromRound) return 0;
  return (normalFromRound - round) / (normalFromRound - fullEaseRounds);
};
