import type { DailyRun } from '../../shared/api.ts';
import { addDays } from '../../shared/day.ts';
import { parseSkin } from '../../shared/skins.ts';
import type { SkinId } from '../../shared/skins.ts';
import { parseTeam } from '../../shared/team.ts';
import type { Team } from '../../shared/team.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

/** How many runs of the day are kept: the best ones. */
export const RUNS_KEPT = 20;

const runKey = (day: string, userId: string): string => `run:${day}:${userId}`;

/** Keep a user's best run of the day if it is good enough for the top 20. `path` has already been validated. */
export type RunMeta = { team: Team | null; skin: SkinId; winner: boolean };

export const saveRun = async (store: Store, day: string, userId: string, username: string, score: number, path: string, meta: RunMeta): Promise<void> => {
  const full = (await store.zCard(K.runs(day))) >= RUNS_KEPT;
  const bottom = full ? (await store.zBottom(K.runs(day), 1))[0] : undefined;
  const mine = await store.zScore(K.runs(day), userId);
  // Full board: only a score above the lowest kept one gets in (unless it replaces your own earlier run).
  if (full && mine === undefined && bottom && score <= bottom.score) return;
  // Plain writes, not a WATCH transaction on the shared board: any other player's write between the WATCH and the commit
  // would cancel it without an error, and this run would silently not be saved. The run's data goes first, so the board
  // never points at a run that is not there.
  await store.hSet(runKey(day, userId), { username, score: String(score), path, skin: meta.skin, winner: meta.winner ? '1' : '0', ...(meta.team ? { team: meta.team } : {}) });
  await store.expire(runKey(day, userId), TTL_SECONDS);
  await store.zAdd(K.runs(day), userId, score);
  await store.expire(K.runs(day), TTL_SECONDS);
  if ((await store.zCard(K.runs(day))) > RUNS_KEPT) {
    const out = (await store.zBottom(K.runs(day), 1))[0];
    if (out) {
      await store.zRem(K.runs(day), [out.member]);
      await store.del(runKey(day, out.member));
    }
  }
};export const loadRun = async (store: Store, day: string, userId: string): Promise<DailyRun | null> => {
  const h = await store.hGetAll(runKey(day, userId));
  const score = Number(h.score);
  if (!h.username || !h.path || !Number.isFinite(score)) return null;
  const team = parseTeam(h.team);
  const skin = parseSkin(h.skin);
  return { id: userId, username: h.username, score, path: h.path, ...(team ? { team } : {}), ...(skin ? { skin } : {}), ...(h.winner === '1' ? { winner: true } : {}) };
};

/**
 * Up to `count` of the day's best runs, never your own. Players who posted their run (the bounty list) come first,
 * then random picks from the top 20. Bounty runs carry `bounty: true`.
 */
export const pickRuns = async (store: Store, day: string, exceptUserId: string | undefined, count: number): Promise<DailyRun[]> => {
  const top = (await store.zTop(K.runs(day), RUNS_KEPT)).filter((e) => e.member !== exceptUserId);
  const bounty = await store.hGetAll(K.bounty(day));
  const wanted = top.filter((e) => bounty[e.member] === '1');
  const rest = top.filter((e) => bounty[e.member] !== '1');
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = rest[i];
    const b = rest[j];
    if (a && b) {
      rest[i] = b;
      rest[j] = a;
    }
  }
  const out: DailyRun[] = [];
  for (const e of [...wanted, ...rest].slice(0, count)) {
    const run = await loadRun(store, day, e.member);
    if (run) out.push(bounty[e.member] === '1' ? { ...run, bounty: true } : run);
  }
  return out;
};

export type Champion = { userId: string; username: string; run: DailyRun | null };

/** Yesterday's #1 on the daily board, and their recorded run if it was kept. */
export const yesterdaysChampion = async (store: Store, day: string): Promise<Champion | null> => {
  const yesterday = addDays(day, -1);
  const top = (await store.zTop(K.board(yesterday), 1))[0];
  if (!top) return null;
  const username = await store.hGet(K.names(yesterday), top.member);
  if (!username) return null;
  return { userId: top.member, username, run: await loadRun(store, yesterday, top.member) };
};
