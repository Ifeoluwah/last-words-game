import { EXPIRED_MESSAGE, PRIVATE, isCode, makeCode, matchSpace } from '../../shared/privateRoom.ts';
import type { PrivateMode, PrivatePlayer, PrivateStatus } from '../../shared/privateRoom.ts';
import { ROUND_SECONDS } from '../../shared/snake/constants.ts';
import { isRecord } from '../../shared/validate.ts';
import { K } from './keys.ts';
import type { Result } from './result.ts';
import type { Store } from './storeTypes.ts';

/**
 * "Play with a friend": a room for two, found by a 4-letter code. The room is one short-lived JSON value in Redis; the
 * match itself runs on the ordinary live layer (core/live.ts) in its own namespace, `matchSpace(code, match)`, so it has
 * its own Redis room and its own realtime channel. Friend matches never touch the board, team totals or missions.
 */

type Member = { u: string; n: string; sk?: string };
/**
 * `expiresAt` (ms): when the code stops working, if no friend has joined by then. `back1` / `back2`: the match each
 * player last came back to the lobby after (pressed Rematch); equal to `match` means they are in the lobby now.
 */
type Room = { day: string; host: Member; guest: Member | null; mode: PrivateMode; match: number; closed: boolean; expiresAt: number; back1: number; back2: number };

export type FriendProfile = { username: string; skin: string };

const fail = (message: string, status: 400 | 403 | 404 | 429 = 400): Result<never> => ({ ok: false, status, error: { status: 'error', code: status === 404 ? 'not_found' : status === 403 ? 'forbidden' : status === 429 ? 'rate_limited' : 'bad_request', message } });

const isMember = (v: unknown): v is Member => isRecord(v) && typeof v.u === 'string' && typeof v.n === 'string' && (v.sk === undefined || typeof v.sk === 'string');

const parseRoom = (raw: string | undefined): Room | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!isRecord(v) || typeof v.day !== 'string' || !isMember(v.host) || !(v.guest === null || isMember(v.guest))) return null;
    if ((v.mode !== 'coop' && v.mode !== 'rivalry') || typeof v.match !== 'number' || typeof v.expiresAt !== 'number') return null;
    const back = (x: unknown): number => (typeof x === 'number' ? x : 0);
    return { day: v.day, host: v.host, guest: v.guest, mode: v.mode, match: v.match, closed: v.closed === true, expiresAt: v.expiresAt, back1: back(v.back1), back2: back(v.back2) };
  } catch {
    return null;
  }
};

const member = (userId: string, p: FriendProfile): Member => ({ u: userId, n: p.username, ...(p.skin !== 'default' ? { sk: p.skin } : {}) });
const shown = (m: Member): PrivatePlayer => ({ n: m.n, ...(m.sk ? { sk: m.sk } : {}) });

/** In the lobby for the next match: before the first match everyone in the room is; after one, whoever pressed Rematch. */
const inLobby = (room: Room, slot: 1 | 2): boolean => (slot === 2 && !room.guest ? false : room.match === 0 || (slot === 1 ? room.back1 : room.back2) === room.match);

/** Waiting for a friend, and the code's 5 minutes are up. Once both are in, the code no longer matters. */
const expired = (room: Room, now: number): boolean => !room.guest && room.match === 0 && now >= room.expiresAt;

/**
 * How long the room's Redis key should live from now. Waiting: the code's time left, plus a while to say "expired".
 * Both in: `pairedSeconds`, renewed by every poll. A match: the round plus results and a rematch.
 */
const ttlFor = (room: Room, now: number): number => {
  if (room.match > 0) return ROUND_SECONDS + PRIVATE.afterRoundSeconds;
  if (room.guest) return PRIVATE.pairedSeconds;
  return Math.max(1, Math.ceil((room.expiresAt - now) / 1000)) + PRIVATE.expiredNoticeSeconds;
};

const save = async (store: Store, code: string, room: Room, now: number): Promise<void> => {
  await store.set(K.privateRoom(code), JSON.stringify(room), ttlFor(room, now));
};

const statusOf = async (store: Store, code: string, room: Room, you: 1 | 2, now: number): Promise<PrivateStatus> => {
  const res = room.match > 0 ? await store.hGetAll(K.privateResult(code, room.match)) : {};
  const results: PrivateStatus['results'] = {};
  for (const slot of [1, 2] as const) {
    const v = Number(res[String(slot)]);
    if (res[String(slot)] !== undefined && Number.isFinite(v)) results[slot] = v;
  }
  const expiresIn = room.guest || room.match > 0 ? null : Math.max(0, Math.ceil((room.expiresAt - now) / 1000));
  const back = { 1: inLobby(room, 1), 2: inLobby(room, 2) };
  return { code, you, host: shown(room.host), guest: room.guest ? shown(room.guest) : null, mode: room.mode, match: room.match, results, closed: room.closed, expiresIn, back };
};

/** The room and your slot in it, or the error to send. */
const load = async (store: Store, userId: string, code: unknown): Promise<Result<{ code: string; room: Room; you: 1 | 2 }>> => {
  if (!isCode(code)) return fail('Codes are 4 letters.');
  const room = parseRoom(await store.get(K.privateRoom(code)));
  if (!room) return fail('No room with that code. It may have expired.', 404);
  const you = room.host.u === userId ? 1 : room.guest?.u === userId ? 2 : null;
  if (!you) return fail('You are not in that room.', 403);
  return { ok: true, value: { code, room, you } };
};

/** A new room with a fresh code; you are the host. */
export const createRoom = async (store: Store, day: string, userId: string, profile: FriendProfile, now: number = Date.now(), rand: () => number = Math.random): Promise<Result<PrivateStatus>> => {
  const room: Room = { day, host: member(userId, profile), guest: null, mode: 'coop', match: 0, closed: false, expiresAt: now + PRIVATE.codeSeconds * 1000, back1: 0, back2: 0 };
  for (let i = 0; i < PRIVATE.codeTries; i++) {
    const code = makeCode(rand);
    if (await store.setNX(K.privateRoom(code), JSON.stringify(room), ttlFor(room, now))) {
      console.log(`private create ${code} on ${day}, good for ${PRIVATE.codeSeconds} s`);
      return { ok: true, value: await statusOf(store, code, room, 1, now) };
    }
  }
  return fail('Could not make a code. Try again.');
};

/** Join a friend's room by its code. Joining again (same player) is harmless. */
export const joinPrivate = async (store: Store, userId: string, profile: FriendProfile, rawCode: unknown, now: number = Date.now()): Promise<Result<PrivateStatus>> => {
  if (!isCode(rawCode)) return fail('Codes are 4 letters.');
  const room = parseRoom(await store.get(K.privateRoom(rawCode)));
  if (!room) return fail('No room with that code. Check the letters with your friend.', 404);
  if (room.closed || expired(room, now)) {
    console.log(`private join ${rawCode} refused: ${room.closed ? 'closed' : 'expired'}`);
    return fail(room.closed ? 'That room has closed. Ask your friend for a new code.' : EXPIRED_MESSAGE, 404);
  }
  if (room.host.u === userId) return fail('That is your own code. Send it to a friend.');
  if (room.guest && room.guest.u !== userId) return fail('That room is full.', 403);
  // Joining puts you in the lobby for the next match.
  const next: Room = { ...room, guest: member(userId, profile), back2: room.match };
  await save(store, rawCode, next, now);
  console.log(`private join ${rawCode}: 2/${PRIVATE.players}`);
  return { ok: true, value: await statusOf(store, rawCode, next, 2, now) };
};

/** What the room is doing. With both players in, polling keeps the room open; a waiting code still ends on time. */
export const roomStatus = async (store: Store, userId: string, code: unknown, now: number = Date.now()): Promise<Result<PrivateStatus>> => {
  const r = await load(store, userId, code);
  if (!r.ok) return r;
  if (!r.value.room.closed && r.value.room.guest) await store.expire(K.privateRoom(r.value.code), ttlFor(r.value.room, now));
  return { ok: true, value: await statusOf(store, r.value.code, r.value.room, r.value.you, now) };
};

/** Co-op or Rivalry: the host's choice. */
export const setMode = async (store: Store, userId: string, code: unknown, mode: unknown, now: number = Date.now()): Promise<Result<PrivateStatus>> => {
  const r = await load(store, userId, code);
  if (!r.ok) return r;
  if (r.value.you !== 1) return fail('Only the host picks the mode.', 403);
  if (mode !== 'coop' && mode !== 'rivalry') return fail('Unknown mode.');
  const room: Room = { ...r.value.room, mode };
  await save(store, r.value.code, room, now);
  return { ok: true, value: await statusOf(store, r.value.code, room, 1, now) };
};

/** Friend matches running now, after dropping the finished ones. */
export const activeMatches = async (store: Store, now: number): Promise<string[]> => {
  const all = await store.zBottom(K.privateActive, 200);
  const done = all.filter((e) => e.score <= now).map((e) => e.member);
  if (done.length) await store.zRem(K.privateActive, done);
  return all.filter((e) => e.score > now).map((e) => e.member);
};

/**
 * START (or Rematch): the host starts match n+1 for both. Refused when the realtime budget is spent. Any solo round
 * either player had open is closed, so nothing from a friend match can be submitted to the board.
 */
export const startMatch = async (store: Store, userId: string, code: unknown, now: number = Date.now()): Promise<Result<PrivateStatus>> => {
  const r = await load(store, userId, code);
  if (!r.ok) return r;
  const { room, you } = r.value;
  if (you !== 1) return fail('Only the host can start.', 403);
  if (!room.guest) return fail('Your friend has not joined yet.');
  if (!inLobby(room, 1)) return fail('Press Rematch first.');
  if (!inLobby(room, 2)) return fail(`Waiting for u/${room.guest.n} to come back to the lobby.`);
  const running = (await activeMatches(store, now)).filter((c) => c !== r.value.code);
  if (running.length >= PRIVATE.maxActive) return fail('Lots of friend matches are running right now. Try again in a minute.', 429);
  const next: Room = { ...room, match: room.match + 1 };
  await save(store, r.value.code, next, now);
  await store.zAdd(K.privateActive, r.value.code, now + (ROUND_SECONDS + 30) * 1000);
  await store.del(K.roundStart(room.host.u), K.roundStart(room.guest.u));
  console.log(`private start ${r.value.code} match ${next.match} (${next.mode}), ${running.length + 1}/${PRIVATE.maxActive} friend matches running`);
  return { ok: true, value: await statusOf(store, r.value.code, next, 1, now) };
};

/** Your final score for this match, for the summary. It goes nowhere else. */
export const postResult = async (store: Store, userId: string, code: unknown, match: unknown, score: unknown, now: number = Date.now()): Promise<Result<PrivateStatus>> => {
  const r = await load(store, userId, code);
  if (!r.ok) return r;
  const { room, you } = r.value;
  if (match !== room.match || typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > 1_000_000) return fail('Invalid result.');
  await store.atomic([], [
    { op: 'hSet', key: K.privateResult(r.value.code, room.match), fields: { [String(you)]: String(score) } },
    { op: 'expire', key: K.privateResult(r.value.code, room.match), seconds: PRIVATE.afterRoundSeconds },
  ]);
  return { ok: true, value: await statusOf(store, r.value.code, room, you, now) };
};

/** Rematch: back to the room's lobby (same room, same code). The next match starts when the host presses START with both back. */
export const rematch = async (store: Store, userId: string, code: unknown, now: number = Date.now()): Promise<Result<PrivateStatus>> => {
  const r = await load(store, userId, code);
  if (!r.ok) return r;
  const { room, you } = r.value;
  if (room.closed || !room.guest) return fail('Your friend left.', 404);
  const next: Room = you === 1 ? { ...room, back1: room.match } : { ...room, back2: room.match };
  await save(store, r.value.code, next, now);
  console.log(`private rematch ${r.value.code}: ${you === 1 ? 'host' : 'friend'} back in the lobby (${[inLobby(next, 1), inLobby(next, 2)].filter(Boolean).length}/2) after match ${room.match}`);
  return { ok: true, value: await statusOf(store, r.value.code, next, you, now) };
};

/** Leave. The host leaving closes the room; the friend leaving frees their seat (and the code gets a fresh 5 minutes). */
export const leavePrivate = async (store: Store, userId: string, code: unknown, now: number = Date.now()): Promise<Result<{ ok: true }>> => {
  const r = await load(store, userId, code);
  if (!r.ok) return r;
  const room: Room = r.value.you === 1 ? { ...r.value.room, closed: true } : { ...r.value.room, guest: null, back2: 0, expiresAt: now + PRIVATE.codeSeconds * 1000 };
  await save(store, r.value.code, room, now);
  // A closed room's match no longer counts toward the realtime budget.
  if (r.value.you === 1) await store.zRem(K.privateActive, [r.value.code]);
  console.log(`private leave ${r.value.code}: ${r.value.you === 1 ? 'host closed the room' : 'friend left'}`);
  return { ok: true, value: { ok: true } };
};

/** The live-layer namespace for a member's current match, or null if there is no match running for them. */
export const liveSpaceFor = async (store: Store, userId: string, code: unknown): Promise<string | null> => {
  const r = await load(store, userId, code);
  if (!r.ok || r.value.room.match === 0 || r.value.room.closed) return null;
  return matchSpace(r.value.code, r.value.room.match);
};
