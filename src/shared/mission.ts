import { dailyHash } from './daily.ts';
import { MAX_MASS, ROUND_SECONDS } from './snake/constants.ts';
import { TUNING } from './snake/tuning.ts';

export type MissionKind = 'snips' | 'kills' | 'peak' | 'survive';

/** One simple goal per day. `target` is how many (or how long); survive has no count. */
export type Mission = { id: string; kind: MissionKind; target: number; text: string };

export const MISSIONS: readonly Mission[] = [
  { id: 'snip-3', kind: 'snips', target: 3, text: 'Snip 3 tails' },
  { id: 'snip-5', kind: 'snips', target: 5, text: 'Snip 5 tails' },
  { id: 'len-150', kind: 'peak', target: 150, text: 'Reach length 150' },
  { id: 'len-100', kind: 'peak', target: 100, text: 'Reach length 100' },
  { id: 'kills-3', kind: 'kills', target: 3, text: 'Eat 3 snakes' },
  { id: 'survive', kind: 'survive', target: 1, text: 'Survive Sudden Death' },
];

export const missionFor = (day: string): Mission =>
  MISSIONS[dailyHash(day, 'mission') % MISSIONS.length] ?? MISSIONS[0] ?? { id: 'snip-3', kind: 'snips', target: 3, text: 'Snip 3 tails' };

/** What a round has achieved so far. `survived` means alive when the round ended. */
export type RoundStats = { peak: number; kills: number; snips: number; survived: boolean; lives: number; bounty: number; revenge: number; /** Team War: snakes eaten from the other team. */ rival: number; activeSeconds: number };

export const missionValue = (m: Mission, s: RoundStats): number => {
  switch (m.kind) {
    case 'snips':
      return s.snips;
    case 'kills':
      return s.kills;
    case 'peak':
      return s.peak;
    case 'survive':
      return s.survived ? 1 : 0;
  }
};

export const missionMet = (m: Mission, s: RoundStats): boolean => missionValue(m, s) >= m.target;

/** "Snip 3 tails  1/3", or just the text for a survive goal. */
export const missionLabel = (m: Mission, s: RoundStats): string =>
  m.kind === 'survive' ? m.text : `${m.text}  ${Math.min(m.target, Math.floor(missionValue(m, s)))}/${m.target}`;

/** The server's sanity check on claimed stats: nobody snips every second, or survives a round that did not run its length. */
export const statsLookPossible = (s: RoundStats): boolean =>
  Number.isFinite(s.peak) &&
  s.peak >= 0 &&
  s.peak <= MAX_MASS &&
  s.kills >= 0 &&
  s.snips >= 0 &&
  Number.isInteger(s.bounty) &&
  Number.isInteger(s.revenge) &&
  s.bounty >= 0 &&
  s.revenge >= 0 &&
  s.bounty + s.revenge <= s.kills + 1 &&
  Number.isInteger(s.rival) &&
  s.rival >= 0 &&
  s.rival <= s.kills &&
  Number.isInteger(s.lives) &&
  s.lives >= 0 &&
  s.lives <= TUNING.lives.perRound &&
  s.activeSeconds >= 0 &&
  s.activeSeconds <= ROUND_SECONDS + 1 &&
  s.kills <= s.activeSeconds / 2 + 1 &&
  s.snips <= s.activeSeconds / 3 + 1 &&
  (!s.survived || s.activeSeconds >= ROUND_SECONDS - 1);
