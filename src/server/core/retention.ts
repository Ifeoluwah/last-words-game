import { addDays } from '../../shared/day.ts';
import { getGrave } from './graves.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

export type ReturnHook = { text: string; score: number } | null;

export const rememberGrave = async (store: Store, userId: string, day: string, graveId: string): Promise<void> => {
  await store.set(K.lastGrave(userId), `${day}:${graveId}`, TTL_SECONDS);
};

/** The user's grave from the day before `day`, if it still exists. */
export const returnHook = async (store: Store, userId: string, day: string): Promise<ReturnHook> => {
  const raw = await store.get(K.lastGrave(userId));
  if (!raw) return null;
  const [d, id] = raw.split(':');
  if (!d || !id || d !== addDays(day, -1)) return null;
  const g = await getGrave(store, d, id);
  return g ? { text: g.text, score: g.score } : null;
};

/** Record a death day and return the consecutive-day streak. */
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
