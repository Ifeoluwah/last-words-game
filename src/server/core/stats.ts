import type { Stats } from '../../shared/types.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

export const getStats = async (store: Store, day: string): Promise<Stats> => {
  const h = await store.hGetAll(K.stats(day));
  return { deaths: Number(h.deaths ?? 0) || 0, clears: Number(h.clears ?? 0) || 0 };
};

export const bump = async (store: Store, day: string, field: keyof Stats): Promise<number> => {
  const n = await store.hIncrBy(K.stats(day), field, 1);
  await store.expire(K.stats(day), TTL_SECONDS);
  return n;
};
