import { K, TTL_USER_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';
/**
 * Has this player been through (or skipped) the first-run tutorial? Anyone who has already finished a round counts as
 * done, so players from before the tutorial existed never see it.
 */
export const isTutorialDone = async (store: Store, userId: string | undefined): Promise<boolean> => {
  if (!userId) return false;
  if ((await store.get(K.tutorial(userId))) === '1') return true;
  return (Number(await store.hGet(K.career(userId), 'rounds')) || 0) > 0;
};
/** One plain string per player, kept as long as their other data. */
export const markTutorialDone = async (store: Store, userId: string | undefined): Promise<boolean> => {
  if (!userId) return false;
  await store.set(K.tutorial(userId), '1', TTL_USER_SECONDS);
  return true;
};
