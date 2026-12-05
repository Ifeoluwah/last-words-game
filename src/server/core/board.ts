import type { Board, BoardEntry, RoundResponse } from '../../shared/api.ts';
import { modifierFor } from '../../shared/daily.ts';
import { parseStats } from './mission.ts';
import { statsLookPossible } from '../../shared/mission.ts';
import { isRecord } from '../../shared/validate.ts';
import { isPlausibleRun, roundScore, survivorBonus } from '../../shared/snake/score.ts';
import { decodePath, pathProblem } from '../../shared/snake/replay.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Actor, Result } from './play.ts';
import { allow } from './ratelimit.ts';
import { saveRun } from './runs.ts';
import type { Store } from './storeTypes.ts';

export const BOARD_SIZE = 10;

const bad = (message: string): Result<never> => ({ ok: false, status: 400, error: { status: 'error', code: 'bad_request', message } });

/** Today's top 10 plus your own rank. Scores live in one sorted set per day; names in one hash per day. */
export const getBoard = async (store: Store, day: string, userId: string | undefined): Promise<Board> => {
  const [top, players] = await Promise.all([store.zTop(K.board(day), BOARD_SIZE), store.zCard(K.board(day))]);
  const entries: BoardEntry[] = [];
  for (const [i, e] of top.entries()) {
    const username = (await store.hGet(K.names(day), e.member)) ?? 'someone';
    entries.push({ rank: i + 1, username, score: e.score, mine: e.member === userId });
  }
  let me: Board['me'] = null;
  if (userId) {
    const best = await store.zScore(K.board(day), userId);
    const low = await store.zRank(K.board(day), userId);
    if (best !== undefined && low !== undefined) me = { rank: players - low, best };
  }
  return { top: entries, me, players };
};

/** The round began now. Wall-clock time is measured from here, so a round cannot claim more play than time passed. */
export const startRound = async (store: Store, userId: string | undefined, now: number = Date.now()): Promise<void> => {
  if (userId) await store.set(K.roundStart(userId), String(now), 3600);
};

/**
 * A round ended. The score is worked out here from the reported stats (never taken from the client), checked against
 * what active play time allows, and kept only if it beats your best for the day.
 */
export const submitRound = async (
  store: Store,
  day: string,
  actor: Actor,
  body: unknown,
  now: number = Date.now(),
): Promise<Result<RoundResponse>> => {
  const stats = typeof body === 'object' && body !== null && 'stats' in body ? parseStats(body.stats) : null;
  if (!stats || !statsLookPossible(stats)) return bad('Invalid round.');
  const score = roundScore(stats.peak, stats.kills, stats.snips, modifierFor(day).snipPoints) + survivorBonus(stats.survived, stats.souls);
  if (!actor.userId) {
    return { ok: true, value: { accepted: false, score, board: await getBoard(store, day, undefined), reason: 'Log in to join the board.' } };
  }
  if (!(await allow(store, actor.userId, 'run', now))) {
    return { ok: false, status: 429, error: { status: 'error', code: 'rate_limited', message: 'Slow down.' } };
  }
  const startedRaw = await store.get(K.roundStart(actor.userId));
  const started = Number(startedRaw);
  if (!startedRaw || !Number.isFinite(started)) {
    return { ok: true, value: { accepted: false, score, board: await getBoard(store, day, actor.userId), reason: 'No round in progress.' } };
  }
  // One start, one submit.
  await store.del(K.roundStart(actor.userId));
  const wallSeconds = (now - started) / 1000;
  if (!isPlausibleRun(score, stats.activeSeconds, wallSeconds)) {
    return { ok: true, value: { accepted: false, score, board: await getBoard(store, day, actor.userId), reason: 'Score not plausible.' } };
  }
  const best = await store.zScore(K.board(day), actor.userId);
  if (best === undefined || score > best) {
    const rawPath = isRecord(body) && typeof body.path === 'string' ? body.path : null;
    const path = decodePath(rawPath);
    const goodPath = rawPath !== null && path !== null && pathProblem(path, stats.activeSeconds) === null;
    await store.atomic(
      [K.board(day)],
      [
        { op: 'zAdd', key: K.board(day), member: actor.userId, score },
        { op: 'hSet', key: K.names(day), fields: { [actor.userId]: actor.username } },
        { op: 'expire', key: K.board(day), seconds: TTL_SECONDS },
        { op: 'expire', key: K.names(day), seconds: TTL_SECONDS },
      ],
    );
    if (goodPath) await saveRun(store, day, actor.userId, actor.username, score, rawPath);
  }
  return { ok: true, value: { accepted: true, score, board: await getBoard(store, day, actor.userId) } };
};
