import type { Board, BoardEntry, RoundResponse } from '../../shared/api.ts';
import { statsLookPossible } from '../../shared/mission.ts';
import { parseMode } from '../../shared/mode.ts';
import type { GameMode } from '../../shared/mode.ts';
import { bonusPoints, isPlausibleRun, rivalPoints, roundScore, teamWarScore } from '../../shared/snake/score.ts';
import { isUnderdog } from '../../shared/team.ts';
import { decodePath, pathProblem } from '../../shared/snake/replay.ts';
import { isRecord } from '../../shared/validate.ts';
import { addCareer, getCareer, getEquipped, grantNewSkins, unlockedFor } from './career.ts';
import { K, TTL_SECONDS } from './keys.ts';
import { parseStats } from './mission.ts';
import type { Actor, Result } from './result.ts';
import { allow } from './ratelimit.ts';
import { ruleFor } from './rule.ts';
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
    if (best !== undefined && low !== undefined) me = { rank: players - low, best, kills: Number(await store.hGet(K.kills(day), userId)) || 0 };
  }
  return { top: entries, me, players };
};

/**
 * Keep `score` as the user's best of the day. Plain writes, read back to be sure: a WATCH transaction on the shared
 * board key is cancelled, silently, by any other player's write in the same instant, and that is how a higher score
 * could be dropped and an older best stay on the board. Only this user writes their own member, so this is safe.
 */
export const writeBest = async (store: Store, day: string, userId: string, username: string, score: number, kills: number, snips: number): Promise<void> => {
  await store.hSet(K.names(day), { [userId]: username });
  await store.hSet(K.best(day), { [userId]: `${score}|${kills}|${snips}` });
  for (let attempt = 0; attempt < 3; attempt++) {
    await store.zAdd(K.board(day), userId, score);
    const now = await store.zScore(K.board(day), userId);
    if (now !== undefined && now >= score) break;
  }
  await store.expire(K.board(day), TTL_SECONDS);
  await store.expire(K.names(day), TTL_SECONDS);
  await store.expire(K.best(day), TTL_SECONDS);
};
/** The round began now. Wall-clock time is measured from here, so a round cannot claim more play than time passed. */
export const startRound = async (store: Store, userId: string | undefined, now: number = Date.now()): Promise<void> => {
  if (userId) await store.set(K.roundStart(userId), String(now), 3600);
};

const rejected = async (store: Store, day: string, userId: string | undefined, score: number, reason: string, mode: GameMode): Promise<Result<RoundResponse>> => {
  console.warn(`round not counted: ${reason} (score ${score}, ${mode})`);
  return {
    ok: true,
    value: { accepted: false, score, board: await getBoard(store, day, userId), teams: await getTotals(store, day), newSkins: [], reason, mode, teamAdded: 0, underdog: false },
  };
};

/**
 * A round ended. The score is worked out here from the reported stats (never taken from the client), checked against
 * what active play time allows, and kept only if it beats your best for the day. Every accepted round adds to your
 * lifetime counters (for skins) and your streak. A Team War round also scores rival KOs, earns the underdog bonus when
 * your team trails at this moment, and adds to your team's total. A Solo Rush round does none of those.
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
  const mode = isRecord(body) ? parseMode(body.mode) : null;
  if (!mode) return bad('Invalid round.');
  // Rival KOs only exist in Team War.
  const counted = mode === 'team' ? stats : { ...stats, rival: 0 };
  const raw = roundScore(stats.peak, stats.kills, stats.snips, (await ruleFor(store, day)).modifier.snipPoints) + bonusPoints(counted);
  const { userId } = actor;
  if (!userId) return rejected(store, day, undefined, raw, 'Log in to join the board.', mode);
  if (!(await allow(store, userId, 'run', now))) {
    return { ok: false, status: 429, error: { status: 'error', code: 'rate_limited', message: 'Slow down.' } };
  }
  const startedRaw = await store.get(K.roundStart(userId));
  const started = Number(startedRaw);
  if (!startedRaw || !Number.isFinite(started)) return rejected(store, day, userId, raw, 'No round in progress.', mode);
  // One start, one submit.
  await store.del(K.roundStart(userId));
  const wallSeconds = (now - started) / 1000;
  // The cap covers kills, snips and bonuses; rival KOs are limited by the kill count instead.
  if (!isPlausibleRun(raw - rivalPoints(counted.rival), stats.activeSeconds, wallSeconds)) return rejected(store, day, userId, raw, 'Score not plausible.', mode);
  // Team War: drafted on the first round of the day, then +bonus if the team trails right now. Solo Rush touches no team.
  const team = mode === 'team' ? ((await getTeam(store, day, userId)) ?? (await pickTeam(store, day, userId, null))) : await getTeam(store, day, userId);
  const underdog = mode === 'team' && isUnderdog(team, await getTotals(store, day));
  const score = mode === 'team' ? teamWarScore(raw, underdog) : raw;
  if (mode === 'team' && team) await addTeamScore(store, day, team, score);

  // Lifetime counters and the streak decide skins. A win means finishing #1 in a round that ran its full length.
  const won = isRecord(body) && body.won === true && stats.activeSeconds >= 179;
  await addCareer(store, userId, { kills: stats.kills, snips: stats.snips, rounds: 1, wins: won ? 1 : 0 });
  await touchStreak(store, userId, day);
  const career = await getCareer(store, userId, day);
  const newSkins = await grantNewSkins(store, userId, career);

  const bestKills = Number(await store.hGet(K.kills(day), userId)) || 0;
  if (stats.kills > bestKills) {
    await store.hSet(K.kills(day), { [userId]: String(Math.round(stats.kills)) });
    await store.expire(K.kills(day), TTL_SECONDS);
  }
  const best = await store.zScore(K.board(day), userId);
  if (best === undefined || score > best) {
    const rawPath = isRecord(body) && typeof body.path === 'string' ? body.path : null;
    const path = decodePath(rawPath);
    const goodPath = rawPath !== null && path !== null && pathProblem(path, stats.activeSeconds) === null;
    await writeBest(store, day, userId, actor.username, score, stats.kills, stats.snips);
    if (goodPath) {
      const skin = await getEquipped(store, userId, await unlockedFor(store, userId, career));
      await saveRun(store, day, userId, actor.username, score, rawPath, { team, skin, winner: await wasWinner(store, day, userId) });
    }
  }
  const teamAdded = mode === 'team' && team ? score : 0;
  return { ok: true, value: { accepted: true, score, board: await getBoard(store, day, userId), teams: await getTotals(store, day), newSkins, mode, teamAdded, underdog } };
};
