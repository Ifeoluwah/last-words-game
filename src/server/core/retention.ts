import { addDays } from '../../shared/day.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

/** Record a day played and return the consecutive-day streak. */
export const touchStreak = async (store: Store, userId: string, day: string): Promise<number> => {
  const h = await store.hGetAll(K.streak(userId));
  const last = h.lastDay;
  const prev = Number(h.count ?? 0) || 0;
  if (last === day) return Math.max(1, prev);
  const count = last === addDays(day, -1) ? prev + 1 : 1;
  await store.hSet(K.streak(userId), { lastDay: day, count: String(count) });
  await store.expire(K.streak(userId), TTL_SECONDS);
  return count;
};

export const getStreak = async (store: Store, userId: string, day: string): Promise<number> => {
  const h = await store.hGetAll(K.streak(userId));
  const last = h.lastDay;
  return last === day || last === addDays(day, -1) ? Number(h.count ?? 0) || 0 : 0;
};
