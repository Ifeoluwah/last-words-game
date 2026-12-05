import type { Board, BoardEntry, RoundResponse } from '../../shared/api.ts';
import { modifierFor } from '../../shared/daily.ts';
import { statsLookPossible } from '../../shared/mission.ts';
import { bonusPoints, isPlausibleRun, roundScore } from '../../shared/snake/score.ts';
import { decodePath, pathProblem } from '../../shared/snake/replay.ts';
import { isRecord } from '../../shared/validate.ts';
import { addCareer, getCareer, getEquipped, grantNewSkins, unlockedFor } from './career.ts';
import { K, TTL_SECONDS } from './keys.ts';
import { parseStats } from './mission.ts';
import type { Actor, Result } from './play.ts';
import { allow } from './ratelimit.ts';
import { touchStreak } from './retention.ts';
import { saveRun } from './runs.ts';
import type { Store } from './storeTypes.ts';
import { addTeamScore, getTeam, getTotals, pickTeam, wasWinner } from './team.ts';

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

const rejected = async (store: Store, day: string, userId: string | undefined, score: number, reason: string): Promise<Result<RoundResponse>> => ({
  ok: true,
  value: { accepted: false, score, board: await getBoard(store, day, userId), teams: await getTotals(store, day), newSkins: [], reason },
});

/**
 * A round ended. The score is worked out here from the reported stats (never taken from the client), checked against
 * what active play time allows, and kept only if it beats your best for the day. Every accepted round adds to your
 * team's total, to your lifetime counters (for skins) and to your streak.
 */
export const submitRound = async (
  store: Store,
  day: string,
  actor: Actor,
  body: unknown,
  now: number = Date.now(),
): Promise<Result<RoundResponse>> => {
  const stats = isRecord(body) ? parseStats(body.stats) : null;
  if (!stats || !statsLookPossible(stats)) return bad('Invalid round.');
  const score = roundScore(stats.peak, stats.kills, stats.snips, modifierFor(day).snipPoints) + bonusPoints(stats);
  const { userId } = actor;
  if (!userId) return rejected(store, day, undefined, score, 'Log in to join the board.');
  if (!(await allow(store, userId, 'run', now))) {
    return { ok: false, status: 429, error: { status: 'error', code: 'rate_limited', message: 'Slow down.' } };
  }
  const startedRaw = await store.get(K.roundStart(userId));
  const started = Number(startedRaw);
  if (!startedRaw || !Number.isFinite(started)) return rejected(store, day, userId, score, 'No round in progress.');
  // One start, one submit.
  await store.del(K.roundStart(userId));
  const wallSeconds = (now - started) / 1000;
  if (!isPlausibleRun(score, stats.activeSeconds, wallSeconds)) return rejected(store, day, userId, score, 'Score not plausible.');

  // Your team gets the points of every valid round.
  const team = (await getTeam(store, day, userId)) ?? (await pickTeam(store, day, userId, null));
  await addTeamScore(store, day, team, score);

  // Lifetime counters and the streak decide skins. A win means finishing #1 in a round that ran its full length.
  const won = isRecord(body) && body.won === true && stats.activeSeconds >= 179;
  await addCareer(store, userId, { kills: stats.kills, snips: stats.snips, rounds: 1, wins: won ? 1 : 0 });
  await touchStreak(store, userId, day);
  const career = await getCareer(store, userId, day);
  const newSkins = await grantNewSkins(store, userId, career);

  const best = await store.zScore(K.board(day), userId);
  if (best === undefined || score > best) {
    const rawPath = isRecord(body) && typeof body.path === 'string' ? body.path : null;
    const path = decodePath(rawPath);
    const goodPath = rawPath !== null && path !== null && pathProblem(path, stats.activeSeconds) === null;
    await store.atomic(
      [K.board(day)],
      [
        { op: 'zAdd', key: K.board(day), member: userId, score },
        { op: 'hSet', key: K.names(day), fields: { [userId]: actor.username } },
        { op: 'hSet', key: K.best(day), fields: { [userId]: `${score}|${stats.kills}|${stats.snips}` } },
        { op: 'expire', key: K.board(day), seconds: TTL_SECONDS },
        { op: 'expire', key: K.names(day), seconds: TTL_SECONDS },
        { op: 'expire', key: K.best(day), seconds: TTL_SECONDS },
      ],
    );
    if (goodPath) {
      const skin = await getEquipped(store, userId, await unlockedFor(store, userId, career));
      await saveRun(store, day, userId, actor.username, score, rawPath, { team, skin, winner: await wasWinner(store, day, userId) });
    }
  }
  return { ok: true, value: { accepted: true, score, board: await getBoard(store, day, userId), teams: await getTotals(store, day), newSkins } };
};
