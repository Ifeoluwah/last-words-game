import { getStreak } from './retention.ts';
import { LEGACY_SKIN_IDS, SKINS, isUnlocked, parseSkin, unlockedSkins } from '../../shared/skins.ts';
import type { Career, SkinId } from '../../shared/skins.ts';
import { K, TTL_USER_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

export type Counter = 'kills' | 'snips' | 'missions' | 'wins' | 'rounds';

/** Lifetime counters for skins. They expire after 90 quiet days, like everything else about a player. */
export const addCareer = async (store: Store, userId: string, add: Partial<Record<Counter, number>>): Promise<void> => {
  for (const [field, by] of Object.entries(add)) {
    if (by && by > 0) await store.hIncrBy(K.career(userId), field, Math.round(by));
  }
  await store.expire(K.career(userId), TTL_USER_SECONDS);
};

export const getCareer = async (store: Store, userId: string, day: string): Promise<Career> => {
  const h = await store.hGetAll(K.career(userId));
  const n = (k: string): number => Math.max(0, Number(h[k]) || 0);
  return { kills: n('kills'), snips: n('snips'), missions: n('missions'), wins: n('wins'), streak: await getStreak(store, userId, day) };
};

/** Rounds this player has finished (accepted by the server), for the new-player ease. 0 for a guest. */
export const getRoundsPlayed = async (store: Store, userId: string | undefined): Promise<number> =>
  userId ? Math.max(0, Number(await store.hGet(K.career(userId), 'rounds')) || 0) : 0;

/**
 * The kept-skins record, with retired ids moved to their new ones (LEGACY_SKIN_IDS) the first time it is read: the
 * new field is written, the old one deleted. So a renamed skin is never announced as new to someone who had it.
 */
const keptSkins = async (store: Store, userId: string): Promise<Record<string, string>> => {
  const kept = await store.hGetAll(K.skins(userId));
  const old = Object.keys(kept).filter((k) => k in LEGACY_SKIN_IDS);
  if (old.length === 0) return kept;
  const moved: Record<string, string> = {};
  for (const k of old) {
    const to = LEGACY_SKIN_IDS[k];
    if (to && kept[k] === '1') moved[to] = '1';
  }
  await store.atomic([], [
    ...(Object.keys(moved).length > 0 ? [{ op: 'hSet' as const, key: K.skins(userId), fields: moved }] : []),
    { op: 'hDel', key: K.skins(userId), fields: old },
  ]);
  const out = { ...kept, ...moved };
  for (const k of old) delete out[k];
  return out;
};

/** Skins you have earned: the ones kept on record, plus any your counters already pay for. */
export const unlockedFor = async (store: Store, userId: string, career: Career): Promise<SkinId[]> => {
  const kept = await keptSkins(store, userId);
  const out = new Set<SkinId>(unlockedSkins(career));
  for (const s of SKINS) if (kept[s.id] === '1') out.add(s.id);
  return SKINS.map((s) => s.id).filter((id) => out.has(id));
};

/** Record any skin that has just been earned, and return those (so the results screen can announce them). */
export const grantNewSkins = async (store: Store, userId: string, career: Career): Promise<SkinId[]> => {
  const kept = await keptSkins(store, userId);
  // The starter skin is never news.
  const fresh = SKINS.filter((s) => s.unlock !== null && unlockedSkins(career).includes(s.id) && kept[s.id] !== '1').map((s) => s.id);
  if (fresh.length === 0) return [];
  await store.hSet(K.skins(userId), Object.fromEntries(fresh.map((id) => [id, '1'])));
  await store.expire(K.skins(userId), TTL_USER_SECONDS);
  return fresh;
};

export const getEquipped = async (store: Store, userId: string | undefined, unlocked: SkinId[]): Promise<SkinId> => {
  if (!userId) return 'default';
  const raw = await store.get(K.skinEq(userId));
  const id = parseSkin(raw);
  // A retired id (e.g. 'gold-crown') is saved again under its new one.
  if (id && raw !== id) await store.set(K.skinEq(userId), id, TTL_USER_SECONDS);
  return id && unlocked.includes(id) ? id : 'default';
};

/** Equip a skin you own. Returns the skin now worn, or null if it is locked or unknown. */
export const equipSkin = async (store: Store, userId: string, day: string, requested: unknown): Promise<SkinId | null> => {
  const id = parseSkin(requested);
  if (!id) return null;
  const career = await getCareer(store, userId, day);
  const def = SKINS.find((s) => s.id === id);
  const owned = (await unlockedFor(store, userId, career)).includes(id) || (def !== undefined && isUnlocked(def, career));
  if (!owned) return null;
  await store.set(K.skinEq(userId), id, TTL_USER_SECONDS);
  return id;
};
