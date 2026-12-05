import type { TagsResponse } from '../../shared/api.ts';
import { modifierFor } from '../../shared/daily.ts';
import { parseSkin } from '../../shared/skins.ts';
import type { SkinId } from '../../shared/skins.ts';
import { parseTeam } from '../../shared/team.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { isRecord } from '../../shared/validate.ts';
import { equipSkin } from './career.ts';
import { toPublic } from './graveCodec.ts';
import { listGraves } from './graves.ts';
import { K, TTL_SECONDS, TTL_USER_SECONDS } from './keys.ts';
import type { Actor, Result } from './play.ts';
import { allow } from './ratelimit.ts';
import type { Store } from './storeTypes.ts';
import { getTotals, pickTeam } from './team.ts';
import { myVotes } from './votes.ts';

const fail = (status: 400 | 401 | 403 | 404 | 429, code: 'bad_request' | 'forbidden' | 'not_found' | 'rate_limited', message: string): Result<never> => ({
  ok: false,
  status,
  error: { status: 'error', code, message },
});

/** Choose a team for the day (or, with no choice, get put on the smaller one). The first answer is final. */
export const chooseTeam = async (store: Store, day: string, userId: string | undefined, body: unknown): Promise<Result<{ team: Team; teams: TeamTotals }>> => {
  if (!userId) return fail(401, 'forbidden', 'Log in to pick a team.');
  const requested = isRecord(body) ? parseTeam(body.team) : null;
  const team = await pickTeam(store, day, userId, requested);
  return { ok: true, value: { team, teams: await getTotals(store, day) } };
};

export const chooseSkin = async (store: Store, day: string, userId: string | undefined, body: unknown): Promise<Result<{ equipped: SkinId }>> => {
  if (!userId) return fail(401, 'forbidden', 'Log in to equip a skin.');
  const wanted = isRecord(body) ? parseSkin(body.skin) : null;
  if (!wanted) return fail(400, 'bad_request', 'Unknown skin.');
  const equipped = await equipSkin(store, userId, day, wanted);
  return equipped ? { ok: true, value: { equipped } } : fail(403, 'forbidden', 'That skin is still locked.');
};

/**
 * Your ghost killed a Redditor in someone else's round. The runner's id is the member of today's runs board, so a
 * made-up id counts for nothing, and you cannot credit yourself.
 */
export const reportGhostKill = async (store: Store, day: string, reporter: string | undefined, body: unknown, now: number = Date.now()): Promise<Result<{ ok: true }>> => {
  if (!reporter) return fail(401, 'forbidden', 'Log in.');
  const runId = isRecord(body) && typeof body.runId === 'string' && body.runId.length <= 64 ? body.runId : null;
  if (!runId || runId === reporter) return fail(400, 'bad_request', 'Bad ghost.');
  if (!(await allow(store, reporter, 'ghostkill', now))) return fail(429, 'rate_limited', 'Slow down.');
  if ((await store.zScore(K.runs(day), runId)) === undefined) return fail(404, 'not_found', 'That ghost is gone.');
  await store.incrBy(K.ghostKills(runId), 1);
  await store.expire(K.ghostKills(runId), TTL_USER_SECONDS);
  return { ok: true, value: { ok: true } };
};

/** The splash has shown your ghost's kills: start counting again from zero. */
export const clearGhostKills = async (store: Store, userId: string | undefined): Promise<void> => {
  if (userId) await store.del(K.ghostKills(userId));
};

/** The comment text for "Post my run". Built here from stored results so nobody can post a made-up score. */
export const runComment = (username: string, dayNum: number, day: string, best: string): string => {
  const [score, kills, snips] = best.split('|').map((v) => Math.max(0, Math.round(Number(v) || 0)));
  const name = modifierFor(day).name;
  return `\u{1F40D} u/${username} scored ${score ?? 0} on Day ${dayNum} (${name}): ${kills ?? 0} ${kills === 1 ? 'kill' : 'kills'}, ${snips ?? 0} ${snips === 1 ? 'snip' : 'snips'}. Beat my ghost!`;
};

/**
 * "Post my run": once a day, only when the player taps it. Posting puts your ghost on the bounty list for the day
 * (if it made the top 20, so it can be replayed in other rounds).
 */
export const postRun = async (
  store: Store,
  day: string,
  dayNum: number,
  actor: Actor,
  submit: (text: string) => Promise<void>,
): Promise<Result<{ posted: true; bounty: boolean }>> => {
  const { userId } = actor;
  if (!userId) return fail(401, 'forbidden', 'Log in to post your run.');
  const best = await store.hGet(K.best(day), userId);
  if (!best) return fail(400, 'bad_request', 'Finish a round first.');
  // Claim today's single post before sending, so a double tap cannot post twice.
  if ((await store.hGet(K.commented(day), userId)) !== undefined) return fail(429, 'rate_limited', "You've already posted your run today.");
  await store.hSet(K.commented(day), { [userId]: '1' });
  await store.expire(K.commented(day), TTL_SECONDS);
  try {
    await submit(runComment(actor.username, dayNum, day, best));
  } catch (e) {
    await store.atomic([K.commented(day)], [{ op: 'hDel', key: K.commented(day), fields: [userId] }]);
    throw e;
  }
  await store.hSet(K.bounty(day), { [userId]: '1' });
  await store.expire(K.bounty(day), TTL_SECONDS);
  return { ok: true, value: { posted: true, bounty: (await store.zScore(K.runs(day), userId)) !== undefined } };
};

/** The day's best last-words tags: up to 30, ranked by votes with a lift for fresh ones. */
export const listTags = async (store: Store, day: string, userId: string | undefined): Promise<TagsResponse> => {
  const graves = await listGraves(store, day, 30);
  const votes = userId ? await myVotes(store, graves.map((g) => g.id), userId) : {};
  return { tags: graves.map(toPublic), votes };
};
