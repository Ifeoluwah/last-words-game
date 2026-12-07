import type { DailyResponse } from '../../shared/api.ts';
import { modifierFor } from '../../shared/daily.ts';
import { addDays, dayNumber } from '../../shared/day.ts';
import { missionFor } from '../../shared/mission.ts';
import { getBoard } from './board.ts';
import { getCareer, getEquipped, getRoundsPlayed, unlockedFor } from './career.ts';
import { K } from './keys.ts';
import { isMissionDone } from './mission.ts';
import { isTutorialDone } from './tutorial.ts';
import type { RequestInfo } from './request.ts';
import { getStreak } from './retention.ts';
import type { Store } from './storeTypes.ts';
import { getTeam, getTotals, wasWinner, yesterdayResult } from './team.ts';

/** Redditors your ghost has killed since you last looked. */
export const getGhostKills = async (store: Store, userId: string | undefined): Promise<number> =>
  userId ? Math.max(0, Number(await store.get(K.ghostKills(userId))) || 0) : 0;

/** Today's rules, the board, your team, streak and skins. The rules come from the date, so every player gets the same. */
export const buildDaily = async (store: Store, info: Pick<RequestInfo, 'day' | 'launchDay' | 'userId'>): Promise<DailyResponse> => {
  const { day, userId } = info;
  const ended = await yesterdayResult(store, day);
  const career = userId ? await getCareer(store, userId, day) : { kills: 0, snips: 0, missions: 0, wins: 0, streak: 0 };
  const unlocked = userId ? await unlockedFor(store, userId, career) : (['default'] as const).map((s) => s);
  return {
    day,
    dayNumber: dayNumber(day, info.launchDay),
    modifier: modifierFor(day).id,
    mission: missionFor(day),
    missionDone: await isMissionDone(store, day, userId),
    board: await getBoard(store, day, userId),
    team: await getTeam(store, day, userId),
    teams: await getTotals(store, day),
    yesterday: ended ? { winner: ended.winner, up: ended.totals.up, down: ended.totals.down, dayNumber: dayNumber(addDays(day, -1), info.launchDay) } : null,
    winnerBadge: await wasWinner(store, day, userId, ended),
    streak: userId ? await getStreak(store, userId, day) : 0,
    ghostKills: await getGhostKills(store, userId),
    skins: { unlocked, equipped: await getEquipped(store, userId, unlocked), career },
    tutorialDone: await isTutorialDone(store, userId),
    roundsPlayed: await getRoundsPlayed(store, userId),
    posted: userId ? (await store.hGet(K.commented(day), userId)) !== undefined : false,
  };
};
