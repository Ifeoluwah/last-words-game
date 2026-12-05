import type { VoteInput, VoteValue } from '../../shared/types.ts';
import { rankScore } from '../../shared/ranking.ts';
import { getGrave } from './graves.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

export type VoteResult =
  | { ok: true; score: number; myVote: VoteInput }
  | { ok: false; reason: 'missing' | 'own' };

/** What the vote becomes: same vote again or 0 clears it. */
export const nextVote = (prev: VoteInput, requested: VoteInput): VoteInput =>
  requested === 0 || requested === prev ? 0 : requested;

export const parseVote = (v: unknown): VoteInput | null => (v === 1 || v === -1 || v === 0 ? v : null);

const asVote = (raw: string | undefined): VoteInput => (raw === '1' ? 1 : raw === '-1' ? -1 : 0);

export const castVote = async (
  store: Store,
  day: string,
  graveId: string,
  userId: string,
  requested: VoteInput,
): Promise<VoteResult> => {
  const grave = await getGrave(store, day, graveId);
  if (!grave) return { ok: false, reason: 'missing' };
  if (grave.userId === userId) return { ok: false, reason: 'own' };

  const prev = asVote(await store.hGet(K.votes(graveId), userId));
  const next = nextVote(prev, requested);
  const delta = next - prev;
  if (delta === 0) return { ok: true, score: grave.score, myVote: next };

  const score = grave.score + delta;
  const gKey = K.grave(day, graveId);
  await store.atomic(
    [K.votes(graveId), gKey],
    [
      next === 0
        ? { op: 'hDel', key: K.votes(graveId), fields: [userId] }
        : { op: 'hSet', key: K.votes(graveId), fields: { [userId]: String(next satisfies VoteValue) } },
      { op: 'hSet', key: gKey, fields: { score: String(score) } },
      { op: 'zAdd', key: K.graves(day), member: graveId, score: rankScore(grave.createdAt, score) },
      { op: 'expire', key: K.votes(graveId), seconds: TTL_SECONDS },
    ],
  );
  return { ok: true, score, myVote: next };
};

/** The user's votes on the given graves, for rendering their buttons. */
export const myVotes = async (
  store: Store,
  graveIds: string[],
  userId: string,
): Promise<Record<string, VoteValue>> => {
  const out: Record<string, VoteValue> = {};
  const rows = await Promise.all(graveIds.map((id) => store.hGet(K.votes(id), userId)));
  rows.forEach((raw, i) => {
    const v = asVote(raw);
    const id = graveIds[i];
    if (id && v !== 0) out[id] = v;
  });
  return out;
};
