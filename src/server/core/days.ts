import { isValidDay, levelIndexFor, utcDay } from '../../shared/day.ts';
import { LEVELS, levelAt } from '../../shared/levels/index.ts';
import type { LevelConfig } from '../../shared/types.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

/** First day the app ran. Set once, on first use. */
export const getLaunchDay = async (store: Store, today: string = utcDay()): Promise<string> => {
  const existing = await store.get(K.launchDay);
  if (existing && isValidDay(existing)) return existing;
  await store.setNX(K.launchDay, today);
  const stored = await store.get(K.launchDay);
  return stored && isValidDay(stored) ? stored : today;
};

export const levelForDay = (day: string, launchDay: string): LevelConfig =>
  levelAt(levelIndexFor(day, launchDay, LEVELS.length));

/** The day a post belongs to. Posts we did not create map to today. */
export const getPostDay = async (store: Store, postId: string | undefined): Promise<string> => {
  if (!postId) return utcDay();
  const stored = await store.get(K.dayForPost(postId));
  return stored && isValidDay(stored) ? stored : utcDay();
};

export const registerPost = async (store: Store, day: string, postId: string): Promise<void> => {
  await store.set(K.postForDay(day), postId, TTL_SECONDS * 4);
  await store.set(K.dayForPost(postId), day, TTL_SECONDS * 4);
};
