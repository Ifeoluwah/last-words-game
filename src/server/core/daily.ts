import { dayNumber } from '../../shared/day.ts';
import type { DailyResponse } from '../../shared/api.ts';
import { modifierFor } from '../../shared/daily.ts';
import type { RequestInfo } from './request.ts';

/** Today's rules for the post's day. Everything here comes from the date, so every player gets the same. */
export const buildDaily = (info: Pick<RequestInfo, 'day' | 'launchDay'>): DailyResponse => ({
  day: info.day,
  dayNumber: dayNumber(info.day, info.launchDay),
  modifier: modifierFor(info.day).id,
});
