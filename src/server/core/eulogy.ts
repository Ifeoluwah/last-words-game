import { isFiniteNumber, isRecord } from '../../shared/validate.ts';
import { K, TTL_SECONDS } from './keys.ts';
import { getGrave } from './graves.ts';
import type { Store } from './storeTypes.ts';

const escapeMd = (s: string): string => s.replace(/[\\`*_{}[\]()#+\-.!|>~<]/g, '\\$&');

export const eulogyText = (dayNum: number, deaths: number, lastWords: string | null): string => {
  const head = deaths === 0 ? `Cleared Day ${dayNum} without dying.` : `Cleared Day ${dayNum} after ${deaths} ${deaths === 1 ? 'death' : 'deaths'}.`;
  return lastWords ? `${head} My last words: '${escapeMd(lastWords)}'` : head;
};

export type EulogyPlan =
  | { ok: true; text: string }
  | { ok: false; status: 400 | 429; message: string };

/** Validate the request, enforce one comment per user per day, and build the comment text. */
export const planEulogy = async (
  store: Store,
  day: string,
  dayNum: number,
  userId: string,
  body: unknown,
): Promise<EulogyPlan> => {
  if (!isRecord(body) || !isFiniteNumber(body.deaths) || body.deaths < 0 || body.deaths > 100_000) {
    return { ok: false, status: 400, message: 'Invalid request.' };
  }
  if (await store.hGet(K.commented(day), userId)) {
    return { ok: false, status: 429, message: "You've already posted your run today." };
  }
  const graveId = await store.hGet(K.userGrave(day), userId);
  const grave = graveId ? await getGrave(store, day, graveId) : null;
  await store.hSet(K.commented(day), { [userId]: '1' });
  await store.expire(K.commented(day), TTL_SECONDS);
  return { ok: true, text: eulogyText(dayNum, Math.round(body.deaths), grave?.text ?? null) };
};
