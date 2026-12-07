import { TUNING } from './tuning.ts';
import type { Snake } from './types.ts';

/** A ghost to replay, as far as the Raid Boss cares: who it was, and whether it is the boss. */
type Spec = { username: string; boss?: boolean };

/**
 * The Daily Raid Boss: yesterday's champion's ghost comes back 1.5x as thick and gold, and drops 3x loot when you take
 * it down. One per round (a slain ghost stays down for the rest of the round), and never in a player's first-ever round.
 */
export const withRaidBoss = <T extends Spec>(ghosts: readonly T[], champion: string | null, roundsPlayed: number): (T & { boss: boolean })[] => {
  const on = champion !== null && roundsPlayed >= TUNING.raidBoss.minRoundsPlayed;
  let given = false;
  return ghosts.map((g) => {
    const boss = on && !given && g.username === champion;
    if (boss) given = true;
    return { ...g, boss };
  });
};

export const isRaidBoss = (s: Snake): boolean => s.replay?.boss === true;

/** The Raid Boss is drawn and hit as a thicker snake; everyone else at their usual size. */
export const sizeScale = (s: Snake): number => (isRaidBoss(s) ? TUNING.raidBoss.scale : 1);
