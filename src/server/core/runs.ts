import type { DailyRun } from '../../shared/api.ts';
import { addDays } from '../../shared/day.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

/** How many runs of the day are kept: the best ones. */
export const RUNS_KEPT = 20;

const runKey = (day: string, userId: string): string => `run:${day}:${userId}`;

/** Keep a user's best run of the day if it is good enough for the top 20. `path` has already been validated. */
export const saveRun = async (store: Store, day: string, userId: string, username: string, score: number, path: string): Promise<void> => {
  const full = (await store.zCard(K.runs(day))) >= RUNS_KEPT;
  const bottom = full ? (await store.zBottom(K.runs(day), 1))[0] : undefined;
  const mine = await store.zScore(K.runs(day), userId);
  // Full board: only a score above the lowest kept one gets in (unless it replaces your own earlier run).
  if (full && mine === undefined && bottom && score <= bottom.score) return;
  await store.atomic(
    [K.runs(day)],
    [
      { op: 'zAdd', key: K.runs(day), member: userId, score },
      { op: 'hSet', key: runKey(day, userId), fields: { username, score: String(score), path } },
      { op: 'expire', key: K.runs(day), seconds: TTL_SECONDS },
      { op: 'expire', key: runKey(day, userId), seconds: TTL_SECONDS },
    ],
  );
  if ((await store.zCard(K.runs(day))) > RUNS_KEPT) {
    const out = (await store.zBottom(K.runs(day), 1))[0];
    if (out) {
      await store.atomic([K.runs(day)], [{ op: 'zRem', key: K.runs(day), members: [out.member] }, { op: 'del', keys: [runKey(day, out.member)] }]);
    }
  }
};

export const loadRun = async (store: Store, day: string, userId: string): Promise<DailyRun | null> => {
  const h = await store.hGetAll(runKey(day, userId));
  const score = Number(h.score);
  if (!h.username || !h.path || !Number.isFinite(score)) return null;
  return { id: userId, username: h.username, score, path: h.path };
};

/** Up to `count` of the day's best runs, chosen at random from the top 20, never your own. */
export const pickRuns = async (store: Store, day: string, exceptUserId: string | undefined, count: number): Promise<DailyRun[]> => {
  const top = (await store.zTop(K.runs(day), RUNS_KEPT)).filter((e) => e.member !== exceptUserId);
  for (let i = top.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = top[i];
    const b = top[j];
    if (a && b) {
      top[i] = b;
      top[j] = a;
    }
  }
  const out: DailyRun[] = [];
  for (const e of top.slice(0, count)) {
    const run = await loadRun(store, day, e.member);
    if (run) out.push(run);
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
