import { LIVE, parseLiveEvent, unpackState } from '../../shared/live.ts';
import type { LiveMsg, LivePlayer } from '../../shared/live.ts';
import { isRecord } from '../../shared/validate.ts';
import { K } from './keys.ts';
import type { Store } from './storeTypes.ts';

/** What the server remembers about one player in a room. `u` (the user id) never leaves the server. */
type Entry = { u: string; n: string; tm?: 'up' | 'down'; sk?: string; w?: boolean; d?: string; ts: number };

export type Profile = { username: string; team: 'up' | 'down' | null; skin: string; winner: boolean };

const parseEntry = (raw: string | undefined): Entry | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!isRecord(v) || typeof v.u !== 'string' || typeof v.n !== 'string' || typeof v.ts !== 'number') return null;
    return {
      u: v.u,
      n: v.n,
      ts: v.ts,
      ...(v.tm === 'up' || v.tm === 'down' ? { tm: v.tm } : {}),
      ...(typeof v.sk === 'string' ? { sk: v.sk } : {}),
      ...(v.w === true ? { w: true } : {}),
      ...(typeof v.d === 'string' ? { d: v.d } : {}),
    };
  } catch {
    return null;
  }
};

const fresh = (e: Entry | null, now: number): e is Entry => e !== null && now - e.ts <= LIVE.staleSeconds * 1000;

const isRoom = (r: unknown): r is number => typeof r === 'number' && Number.isInteger(r) && r >= 1 && r <= LIVE.maxRooms;

const publicOf = (p: number, e: Entry): LivePlayer => ({
  p,
  n: e.n,
  ...(e.tm ? { tm: e.tm } : {}),
  ...(e.sk ? { sk: e.sk } : {}),
  ...(e.w ? { w: true } : {}),
  ...(e.d ? { d: e.d } : {}),
});

const write = async (store: Store, day: string, room: number, p: number, e: Entry): Promise<void> => {
  await store.atomic([], [
    { op: 'hSet', key: K.liveRoom(day, room), fields: { [String(p)]: JSON.stringify(e) } },
    // The whole room disappears 5 s after the last update, so closed apps drop out on their own.
    { op: 'expire', key: K.liveRoom(day, room), seconds: LIVE.staleSeconds },
  ]);
};

export type Joined = { room: number; pid: number; players: LivePlayer[]; join: LiveMsg };

/**
 * Give a player a room with space (up to LIVE.roomSize humans) and a slot in it. Rooms are tried in order, so the early ones fill
 * first. Joining again with the same user keeps the same slot. Returns null when every room is full.
 */
export const joinRoom = async (store: Store, day: string, userId: string, profile: Profile, now: number = Date.now()): Promise<Joined | null> => {
  for (let room = 1; room <= LIVE.maxRooms; room++) {
    const h = await store.hGetAll(K.liveRoom(day, room));
    const entries = new Map<number, Entry>();
    for (const [field, raw] of Object.entries(h)) {
      const e = parseEntry(raw);
      const p = Number(field);
      if (fresh(e, now) && Number.isInteger(p)) entries.set(p, e);
    }
    let pid = [...entries].find(([, e]) => e.u === userId)?.[0];
    if (pid === undefined) {
      if (entries.size >= LIVE.roomSize) continue;
      pid = 1;
      while (entries.has(pid)) pid++;
    }
    const entry: Entry = {
      u: userId,
      n: profile.username,
      ts: now,
      ...(profile.team ? { tm: profile.team } : {}),
      ...(profile.skin !== 'default' ? { sk: profile.skin } : {}),
      ...(profile.winner ? { w: true } : {}),
    };
    await write(store, day, room, pid, entry);
    const players = [...entries].filter(([p]) => p !== pid).map(([p, e]) => publicOf(p, e));
    const join: LiveMsg = { t: 'j', p: pid, n: profile.username, ...(entry.tm ? { tm: entry.tm } : {}), ...(entry.sk ? { sk: entry.sk } : {}), ...(entry.w ? { w: true } : {}) };
    return { room, pid, players, join };
  }
  return null;
};

/** The sender's entry, if `userId` really holds slot `pid` in this room. */
const member = async (store: Store, day: string, room: unknown, pid: unknown, userId: string, now: number): Promise<{ room: number; pid: number; entry: Entry } | null> => {
  if (!isRoom(room) || typeof pid !== 'number' || !Number.isInteger(pid) || pid < 1 || pid > LIVE.roomSize) return null;
  const entry = parseEntry(await store.hGet(K.liveRoom(day, room), String(pid)));
  return fresh(entry, now) && entry.u === userId ? { room, pid, entry } : null;
};

/** A state post. Returns the message to relay, or null if it is not from a member or the state is not valid. */
export const postState = async (store: Store, day: string, userId: string, body: unknown, now: number = Date.now()): Promise<{ room: number; msg: LiveMsg } | null> => {
  if (!isRecord(body) || !unpackState(body.d)) return null;
  const m = await member(store, day, body.room, body.p, userId, now);
  if (!m || typeof body.d !== 'string') return null;
  await write(store, day, m.room, m.pid, { ...m.entry, d: body.d, ts: now });
  return { room: m.room, msg: { t: 's', p: m.pid, d: body.d } };
};

/** An event post (death, snip, lunge, emote). Emotes are limited to one per 2 s per player. */
export const postEvent = async (store: Store, day: string, userId: string, body: unknown, now: number = Date.now()): Promise<{ room: number; msg: LiveMsg } | null> => {
  if (!isRecord(body)) return null;
  const event = parseLiveEvent(body.e);
  const m = await member(store, day, body.room, body.p, userId, now);
  if (!event || !m) return null;
  if (event.t === 'e' && !(await store.setNX(K.liveEmote(userId), '1', LIVE.emoteGapSeconds))) return null;
  // Keep the player alive in the room even if they only send events for a while.
  await write(store, day, m.room, m.pid, { ...m.entry, ts: now });
  return { room: m.room, msg: { ...event, p: m.pid } };
};

/** Leave early (best effort; the entry would expire anyway). */
export const leaveRoom = async (store: Store, day: string, userId: string, body: unknown, now: number = Date.now()): Promise<{ room: number; msg: LiveMsg } | null> => {
  if (!isRecord(body)) return null;
  const m = await member(store, day, body.room, body.p, userId, now);
  if (!m) return null;
  await store.atomic([], [{ op: 'hDel', key: K.liveRoom(day, m.room), fields: [String(m.pid)] }]);
  return { room: m.room, msg: { t: 'x', p: m.pid } };
};
