import type { GhostRun, RunResponse } from '../../shared/api.ts';
import {
  GHOSTS_IN_RACE,
  GHOSTS_PER_BOARD,
  MAX_SAMPLES,
  SAMPLE_EVERY_TICKS,
  bestHeight,
  decodePath,
  pathProblem,
  reachesGoal,
  runScore,
} from '../../shared/run.ts';
import type { LevelConfig } from '../../shared/types.ts';
import { isFiniteNumber, isRecord } from '../../shared/validate.ts';
import { newGraveId } from './graves.ts';
import { K, TTL_SECONDS } from './keys.ts';
import { allow } from './ratelimit.ts';
import type { Actor, Result } from './play.ts';
import type { Store, WriteOp } from './storeTypes.ts';

const bad = (message: string): Result<never> => ({
  ok: false,
  status: 400,
  error: { status: 'error', code: 'bad_request', message },
});

/** Runs shorter than this are not worth a ghost. */
const MIN_HEIGHT = 3;

const toGhost = (h: Record<string, string>, id: string, userId: string | undefined): GhostRun | null => {
  const { username, path } = h;
  const height = Number(h.height);
  const ticks = Number(h.ticks);
  if (!username || !path || !Number.isFinite(height) || !Number.isFinite(ticks)) return null;
  return { id, username, height, ticks, finished: h.finished === '1', path, mine: userId !== undefined && h.userId === userId };
};

/** Validate a finished attempt. Solo runs compete for the day's ghost board; race runs are checked but never stored. */
export const submitRun = async (
  store: Store,
  day: string,
  level: LevelConfig,
  actor: Actor,
  body: unknown,
  now: number = Date.now(),
): Promise<Result<RunResponse>> => {
  if (!isRecord(body)) return bad('Invalid request.');
  const { mode, ticks, finished, path: raw } = body;
  if ((mode !== 'solo' && mode !== 'race') || typeof finished !== 'boolean') return bad('Invalid request.');
  if (!isFiniteNumber(ticks) || ticks < 0 || ticks > MAX_SAMPLES * SAMPLE_EVERY_TICKS + SAMPLE_EVERY_TICKS) return bad('Bad run length.');
  const path = decodePath(raw);
  if (!path) return bad('Bad path.');
  const problem = pathProblem(level, path, ticks);
  if (problem) return bad(`Run rejected: ${problem}.`);

  const result = { finished: finished && reachesGoal(level, path), ticks: Math.round(ticks), height: bestHeight(level, path) };
  if (mode === 'race' || !actor.userId || (!result.finished && result.height < MIN_HEIGHT)) {
    return { ok: true, value: { height: result.height, stored: false } };
  }
  if (!(await allow(store, actor.userId, 'run', now))) {
    return { ok: false, status: 429, error: { status: 'error', code: 'rate_limited', message: 'Slow down, ghost.' } };
  }

  const score = runScore(result);
  const oldId = await store.hGet(K.userGhost(day), actor.userId);
  if (oldId) {
    const oldScore = await store.zScore(K.ghosts(day), oldId);
    if (oldScore !== undefined && oldScore >= score) return { ok: true, value: { height: result.height, stored: false } };
  }

  const id = newGraveId(now);
  const ops: WriteOp[] = [];
  if (oldId) {
    ops.push({ op: 'del', keys: [K.ghost(day, oldId)] }, { op: 'zRem', key: K.ghosts(day), members: [oldId] });
  }
  ops.push(
    {
      op: 'hSet',
      key: K.ghost(day, id),
      fields: {
        userId: actor.userId,
        username: actor.username,
        height: String(result.height),
        ticks: String(result.ticks),
        finished: result.finished ? '1' : '0',
        path: typeof raw === 'string' ? raw : '',
      },
    },
    { op: 'zAdd', key: K.ghosts(day), member: id, score },
    { op: 'hSet', key: K.userGhost(day), fields: { [actor.userId]: id } },
    { op: 'expire', key: K.ghost(day, id), seconds: TTL_SECONDS },
    { op: 'expire', key: K.ghosts(day), seconds: TTL_SECONDS },
    { op: 'expire', key: K.userGhost(day), seconds: TTL_SECONDS },
  );
  await store.atomic([K.userGhost(day)], ops);  await trimBoard(store, day);

  const board = await store.zTop(K.ghosts(day), GHOSTS_PER_BOARD);
  const index = board.findIndex((e) => e.member === id);
  return { ok: true, value: { height: result.height, stored: index >= 0, ...(index >= 0 ? { rank: index + 1 } : {}) } };
};

/** Keep only the best runs on the board; evicted runs lose their path too. */
const trimBoard = async (store: Store, day: string): Promise<void> => {
  const extra = (await store.zCard(K.ghosts(day))) - GHOSTS_PER_BOARD;
  if (extra <= 0) return;
  for (const { member } of await store.zBottom(K.ghosts(day), extra)) {
    const h = await store.hGetAll(K.ghost(day, member));
    const ops: WriteOp[] = [
      { op: 'del', keys: [K.ghost(day, member)] },
      { op: 'zRem', key: K.ghosts(day), members: [member] },
    ];
    if (h.userId) ops.push({ op: 'hDel', key: K.userGhost(day), fields: [h.userId] });
    await store.atomic([], ops);
  }
};

/** The best recorded runs of the day, up to `max`, best first. Includes the player's own best (`mine`). */
export const listGhosts = async (store: Store, day: string, userId: string | undefined, max = GHOSTS_IN_RACE): Promise<GhostRun[]> => {
  const top = await store.zTop(K.ghosts(day), max);
  const rows = await Promise.all(top.map(async (e) => toGhost(await store.hGetAll(K.ghost(day, e.member)), e.member, userId)));
  return rows.filter((g): g is GhostRun => g !== null);
};
