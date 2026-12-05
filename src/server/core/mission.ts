import type { MissionResponse } from '../../shared/api.ts';
import { missionFor, missionMet, statsLookPossible } from '../../shared/mission.ts';
import type { RoundStats } from '../../shared/mission.ts';
import { isFiniteNumber, isRecord } from '../../shared/validate.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Actor, Result } from './play.ts';
import type { Store } from './storeTypes.ts';

const bad = (message: string): Result<never> => ({ ok: false, status: 400, error: { status: 'error', code: 'bad_request', message } });

export const isMissionDone = async (store: Store, day: string, userId: string | undefined): Promise<boolean> =>
  userId !== undefined && (await store.hGet(K.mission(day), userId)) === '1';

/** Read the stats a client sends. Anything that is not a plain finite number is rejected. */
export const parseStats = (v: unknown): RoundStats | null => {
  if (!isRecord(v) || typeof v.survived !== 'boolean') return null;
  const { peak, kills, snips, activeSeconds, souls } = v;
  if (!isFiniteNumber(peak) || !isFiniteNumber(kills) || !isFiniteNumber(snips) || !isFiniteNumber(activeSeconds) || !isFiniteNumber(souls)) return null;
  return { peak, kills, snips, activeSeconds, souls, survived: v.survived };
};

/** Mark today's mission done for this user, if the claimed stats meet it and look possible. One hash per day, one field per user. */
export const recordMission = async (store: Store, day: string, actor: Actor, body: unknown): Promise<Result<MissionResponse>> => {
  if (!actor.userId) return { ok: false, status: 401, error: { status: 'error', code: 'forbidden', message: 'Log in to track missions.' } };
  const stats = isRecord(body) ? parseStats(body.stats) : null;
  if (!stats || !statsLookPossible(stats)) return bad('Invalid stats.');
  if (!missionMet(missionFor(day), stats)) return { ok: true, value: { done: false } };
  await store.hSet(K.mission(day), { [actor.userId]: '1' });
  await store.expire(K.mission(day), TTL_SECONDS);
  return { ok: true, value: { done: true } };
};
