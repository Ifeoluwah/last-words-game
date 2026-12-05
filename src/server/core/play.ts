import type { ApiError, ClearResponse, DeathResponse, VoteResponse } from '../../shared/api.ts';
import { dayNumber } from '../../shared/day.ts';
import { toPublic } from './graveCodec.ts';
import { isFiniteNumber, isInBounds, isRecord, parseCause, parseEcho } from '../../shared/validate.ts';
import type { LevelConfig, StoredGrave } from '../../shared/types.ts';
import { addGrave, newGraveId } from './graves.ts';
import { moderateText } from './moderation.ts';
import { allow } from './ratelimit.ts';
import { rememberGrave, touchStreak } from './retention.ts';
import { bump } from './stats.ts';
import type { Store } from './storeTypes.ts';
import { isStarterId } from '../../shared/levels/starters.ts';
import { castVote, parseVote } from './votes.ts';

export type Result<T> = { ok: true; value: T } | { ok: false; status: 400 | 401 | 403 | 404 | 429; error: ApiError };

const fail = (status: 400 | 401 | 403 | 404 | 429, code: ApiError['code'], message: string): Result<never> => ({
  ok: false,
  status,
  error: { status: 'error', code, message },
});

export type Actor = { userId: string | undefined; username: string };

export const recordDeath = async (
  store: Store,
  day: string,
  level: Pick<LevelConfig, 'width' | 'height'>,
  actor: Actor,
  body: unknown,
  now: number = Date.now(),
): Promise<Result<DeathResponse>> => {
  if (!isRecord(body)) return fail(400, 'bad_request', 'Invalid request.');
  const { x, y } = body;
  if (!isInBounds(level, x, y) || !isFiniteNumber(y)) return fail(400, 'bad_request', 'Bad position.');
  const cause = parseCause(body.cause);
  if (!cause) return fail(400, 'bad_request', 'Bad cause.');
  const echo = parseEcho(level, body.echo);
  if (echo === null) return fail(400, 'bad_request', 'Bad echo.');
  const hasText = typeof body.text === 'string' && body.text.trim().length > 0;
  if (body.text !== undefined && body.text !== null && typeof body.text !== 'string') {
    return fail(400, 'bad_request', 'Bad text.');
  }

  const { userId } = actor;
  if (userId && !(await allow(store, userId, 'death', now))) {
    return fail(429, 'rate_limited', 'Slow down, ghost.');
  }
  const deaths = await bump(store, day, 'deaths');
  const streak = userId ? await touchStreak(store, userId, day) : 0;
  if (!hasText) return { ok: true, value: { deaths, grave: null, streak } };
  if (!userId) return { ok: true, value: { deaths, grave: null, streak, rejected: 'Log in to leave a message.' } };

  const mod = moderateText(body.text);
  if (!mod.ok) return { ok: true, value: { deaths, grave: null, streak, rejected: mod.reason } };
  if (!(await allow(store, userId, 'grave', now))) {
    return { ok: true, value: { deaths, grave: null, streak, rejected: 'Too many graves. Wait a minute.' } };
  }

  const grave: StoredGrave = {
    id: newGraveId(now),
    userId,
    username: actor.username,
    x: Math.round(x),
    y: Math.round(y),
    text: mod.text,
    score: 0,
    createdAt: now,
    cause,
    ...(echo ? { echo } : {}),
  };
  await addGrave(store, day, grave);
  await rememberGrave(store, userId, day, grave.id);
  return { ok: true, value: { deaths, grave: toPublic(grave), streak } };
};

export const recordClear = async (store: Store, day: string, launchDay: string, body: unknown): Promise<Result<ClearResponse>> => {
  if (!isRecord(body) || !isFiniteNumber(body.deaths) || body.deaths < 0 || body.deaths > 100_000) {
    return fail(400, 'bad_request', 'Invalid request.');
  }
  const clears = await bump(store, day, 'clears');
  return { ok: true, value: { clears, nextDayNumber: dayNumber(day, launchDay) + 1 } };
};

export const recordVote = async (
  store: Store,
  day: string,
  userId: string | undefined,
  body: unknown,
  now: number = Date.now(),
): Promise<Result<VoteResponse>> => {
  if (!userId) return fail(401, 'forbidden', 'Log in to vote.');
  if (!isRecord(body) || typeof body.graveId !== 'string' || body.graveId.length > 40) {
    return fail(400, 'bad_request', 'Invalid request.');
  }
  if (isStarterId(body.graveId)) return fail(403, 'forbidden', "The game's own graves can't be voted on.");
  const value = parseVote(body.value);
  if (value === null) return fail(400, 'bad_request', 'Invalid vote.');
  if (!(await allow(store, userId, 'vote', now))) return fail(429, 'rate_limited', 'Easy on the votes.');
  const r = await castVote(store, day, body.graveId, userId, value);
  if (!r.ok) {
    return r.reason === 'own'
      ? fail(403, 'forbidden', "You can't vote on your own grave.")
      : fail(404, 'not_found', 'That grave is gone.');
  }
  return { ok: true, value: { graveId: body.graveId, score: r.score, myVote: r.myVote } };
};
