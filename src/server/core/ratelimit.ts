import { K } from './keys.ts';
import type { Store } from './storeTypes.ts';

export const LIMITS = { grave: 10, vote: 30, death: 120, run: 30, ghostkill: 20, live: 900 } as const;
export type RateAction = keyof typeof LIMITS;

/** Count one action. Returns false when the user is over the per-minute limit. */
export const allow = async (
  store: Store,
  userId: string,
  action: RateAction,
  nowMs: number = Date.now(),
): Promise<boolean> => {
  const key = K.rate(userId, action, Math.floor(nowMs / 60_000));
  const n = await store.incrBy(key, 1);
  if (n === 1) await store.expire(key, 120);
  return n <= LIMITS[action];
};
