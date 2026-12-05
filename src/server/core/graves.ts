import { HIDE_AT_NET } from '../../shared/types.ts';
import type { StoredGrave } from '../../shared/types.ts';
import { rankScore } from '../../shared/ranking.ts';
import { fromHash, toHash } from './graveCodec.ts';
import { GRAVE_CAP, K, TOP_GRAVES, TTL_SECONDS } from './keys.ts';
import type { Store, WriteOp } from './storeTypes.ts';

export const newGraveId = (now: number = Date.now()): string =>
  `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const expireAll = (keys: string[]): WriteOp[] =>
  keys.map((key) => ({ op: 'expire', key, seconds: TTL_SECONDS }));

const deleteOps = (day: string, id: string): WriteOp[] => [
  { op: 'del', keys: [K.grave(day, id), K.votes(id)] },
  { op: 'zRem', key: K.graves(day), members: [id] },
];

export const getGrave = async (store: Store, day: string, id: string): Promise<StoredGrave | null> =>
  fromHash(await store.hGetAll(K.grave(day, id)));

/** Save a grave, replacing the user's previous one for that day, then trim to the cap. */
export const addGrave = async (store: Store, day: string, g: StoredGrave): Promise<void> => {
  const oldId = await store.hGet(K.userGrave(day), g.userId);
  const ops: WriteOp[] = [];
  if (oldId) ops.push(...deleteOps(day, oldId));
  ops.push(
    { op: 'hSet', key: K.grave(day, g.id), fields: toHash(g) },
    { op: 'zAdd', key: K.graves(day), member: g.id, score: rankScore(g.createdAt, g.score) },
    { op: 'hSet', key: K.userGrave(day), fields: { [g.userId]: g.id } },
    ...expireAll([K.grave(day, g.id), K.graves(day), K.userGrave(day)]),
  );
  await store.atomic([K.userGrave(day)], ops);
  await trim(store, day);
};

export const trim = async (store: Store, day: string): Promise<void> => {
  const extra = (await store.zCard(K.graves(day))) - GRAVE_CAP;
  if (extra <= 0) return;
  const lowest = await store.zBottom(K.graves(day), extra);
  for (const { member } of lowest) {
    await store.atomic([], deleteOps(day, member));
  }
};

/** Top graves by ranking, hiding heavily downvoted ones. */
export const listGraves = async (store: Store, day: string, limit = TOP_GRAVES): Promise<StoredGrave[]> => {
  const top = await store.zTop(K.graves(day), limit + 50);
  const out: StoredGrave[] = [];
  const chunk = 25;
  for (let i = 0; i < top.length; i += chunk) {
    const rows = await Promise.all(top.slice(i, i + chunk).map((e) => getGrave(store, day, e.member)));
    for (const g of rows) if (g && g.score > HIDE_AT_NET) out.push(g);
  }
  return out.slice(0, limit);
};

/** Moderator removal. Returns false when the grave does not exist. */
export const removeGrave = async (store: Store, day: string, id: string): Promise<boolean> => {
  const g = await getGrave(store, day, id);
  if (!g) return false;
  await store.atomic([K.userGrave(day)], [...deleteOps(day, id), { op: 'hDel', key: K.userGrave(day), fields: [g.userId] }]);
  return true;
};

/** Moderator wipe: remove every grave for a day. Returns how many were removed. */
export const wipeDay = async (store: Store, day: string): Promise<number> => {
  const all = await store.zTop(K.graves(day), GRAVE_CAP + 100);
  for (const { member } of all) await store.atomic([], deleteOps(day, member));
  await store.del(K.graves(day), K.userGrave(day));
  return all.length;
};

/** Best-scoring visible grave of a day (used for yesterday's teaser). */
export const topGrave = async (store: Store, day: string): Promise<StoredGrave | null> => {
  const list = await listGraves(store, day, 25);
  return list.reduce<StoredGrave | null>((best, g) => (!best || g.score > best.score ? g : best), null);
};
