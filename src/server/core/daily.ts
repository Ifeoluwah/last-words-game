import { dayNumber } from '../../shared/day.ts';
import type { DailyResponse } from '../../shared/api.ts';
import { modifierFor } from '../../shared/daily.ts';
import { missionFor } from '../../shared/mission.ts';
import { getBoard } from './board.ts';
import { isMissionDone } from './mission.ts';
import type { RequestInfo } from './request.ts';
import type { Store } from './storeTypes.ts';

/** Today's rules for the post's day. The rules come from the date, so every player gets the same. */
export const buildDaily = async (store: Store, info: Pick<RequestInfo, 'day' | 'launchDay' | 'userId'>): Promise<DailyResponse> => ({
  day: info.day,
  dayNumber: dayNumber(info.day, info.launchDay),
  modifier: modifierFor(info.day).id,
  mission: missionFor(info.day),
  missionDone: await isMissionDone(store, info.day, info.userId),
  board: await getBoard(store, info.day, info.userId),
});
