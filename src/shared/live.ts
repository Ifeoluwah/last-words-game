import { PRIVATE } from './privateRoom.ts';
import { isFiniteNumber, isRecord } from './validate.ts';

/** Every number the live layer depends on, in one place. */
export const LIVE = {
  /**
   * Humans per public room (you plus up to 3 others) and rooms per day post: at most 8 public live players in the
   * subreddit, plus PRIVATE.maxActive friend matches. Anyone past that plays with ghosts and bots as usual. Sized to
   * Devvit's realtime cap, see `liveBudget` below.
   */
  roomSize: 4,
  maxRooms: 2,
  /** A player with no update for this long is gone (and their Redis entry is ignored). */
  staleSeconds: 5,
  /** State posts per second. */
  stateHz: 4,
  /** Remote snakes are drawn this far behind the newest state, so they glide between updates. */
  delaySeconds: 0.35,
  /** One emote per player per this many seconds. */
  emoteGapSeconds: 2,
  /** Give up on a request after this long. Nothing ever waits longer. */
  timeoutMs: 3000,
  /** After this many failed posts in a row the live layer turns itself off. */
  maxFailures: 5,
  /** Devvit realtime allows 100 messages a second per installation (all rooms together). */
  installMessagesPerSecond: 100,
  /** Public rooms and friend matches together may use at most this share of it, even with every one of them full. */
  budgetShare: 0.75,
  /** The server logs each channel's relay counts at most this often, so `devvit logs` shows live traffic. */
  logEverySeconds: 10,
} as const;

/** Realtime messages a second one live player can cause: state posts plus emotes at their fastest. */
const perPlayer = (): number => LIVE.stateHz + 1 / LIVE.emoteGapSeconds;

/** Realtime messages a second with every public room full and every friend match running. */
export const liveBudget = (): number => (LIVE.roomSize * LIVE.maxRooms + PRIVATE.players * PRIVATE.maxActive) * perPlayer();

/** The four quick reactions, on keys 1 to 4. */
export const EMOTES = ['GG', 'NICE', 'RIP', 'OOF'] as const;

export const liveChannel = (day: string, room: number): string => `vr_${day.replace(/[^0-9a-zA-Z_-]/g, '_')}_${room}`;

/** What a client tells the others about its snake. About 12 bytes on the wire. */
export type LiveState = { x: number; y: number; angle: number; mass: number; boosting: boolean; alive: boolean };

const LIMIT = 1200;
const MAX_MASS_X10 = 9000;

const toBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));

/** x, y as Int16, angle as one byte (0..255 around the circle), mass x 10 as Uint16, flags (1 boosting, 2 alive). */
export const packState = (s: LiveState): string => {
  const bytes = new Uint8Array(8);
  const view = new DataView(bytes.buffer);
  view.setInt16(0, Math.max(-LIMIT, Math.min(LIMIT, Math.round(s.x))), true);
  view.setInt16(2, Math.max(-LIMIT, Math.min(LIMIT, Math.round(s.y))), true);
  const turns = (((s.angle / (Math.PI * 2)) % 1) + 1) % 1;
  bytes[4] = Math.round(turns * 255) & 255;
  view.setUint16(5, Math.max(0, Math.min(MAX_MASS_X10, Math.round(s.mass * 10))), true);
  bytes[7] = (s.boosting ? 1 : 0) | (s.alive ? 2 : 0);
  return toBase64(bytes);
};

/** Read a packed state. Returns null for anything that is not exactly what packState makes. */
export const unpackState = (raw: unknown): LiveState | null => {
  if (typeof raw !== 'string' || raw.length !== 12) return null;
  let bin: string;
  try {
    bin = atob(raw);
  } catch {
    return null;
  }
  if (bin.length !== 8) return null;
  const bytes = new Uint8Array(8);
  for (let i = 0; i < 8; i++) bytes[i] = bin.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const x = view.getInt16(0, true);
  const y = view.getInt16(2, true);
  const mass = view.getUint16(5, true);
  if (Math.abs(x) > LIMIT || Math.abs(y) > LIMIT || mass > MAX_MASS_X10) return null;
  const flags = bytes[7] ?? 0;
  return { x, y, angle: ((bytes[4] ?? 0) / 255) * Math.PI * 2, mass: mass / 10, boosting: (flags & 1) !== 0, alive: (flags & 2) !== 0 };
};

/** What a player looks like to the others (no user id ever leaves the server). */
export type LivePlayer = { p: number; n: string; tm?: 'up' | 'down'; sk?: string; w?: boolean; d?: string };

/** Messages on a room's channel. `p` is the sender's slot in the room, stamped by the server. */
export type LiveMsg =
  | { t: 's'; p: number; d: string }
  | { t: 'j'; p: number; n: string; tm?: 'up' | 'down'; sk?: string; w?: boolean }
  | { t: 'x'; p: number }
  | { t: 'd'; p: number; x: number; y: number; m: number; k?: number; kn?: string }
  | { t: 'n'; p: number; to: number }
  | { t: 'l'; p: number }
  | { t: 'e'; p: number; i: number };

/** What a client may send as an event (the server adds `p`). */
export type LiveEvent =
  | { t: 'd'; x: number; y: number; m: number; k?: number; kn?: string }
  | { t: 'n'; to: number }
  | { t: 'l' }
  | { t: 'e'; i: number };

const slot = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= LIVE.roomSize;
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/** Check an event from a client. Returns the cleaned event or null. */
export const parseLiveEvent = (v: unknown): LiveEvent | null => {
  if (!isRecord(v)) return null;
  switch (v.t) {
    case 'd':
      if (!isFiniteNumber(v.x) || !isFiniteNumber(v.y) || !isFiniteNumber(v.m)) return null;
      if (Math.abs(v.x) > LIMIT || Math.abs(v.y) > LIMIT || v.m < 0 || v.m > 900) return null;
      if (v.k !== undefined && !slot(v.k)) return null;
      if (v.kn !== undefined && !text(v.kn, 24)) return null;
      return { t: 'd', x: Math.round(v.x), y: Math.round(v.y), m: Math.round(v.m), ...(v.k !== undefined ? { k: v.k } : {}), ...(v.kn !== undefined ? { kn: v.kn } : {}) };
    case 'n':
      return slot(v.to) ? { t: 'n', to: v.to } : null;
    case 'l':
      return { t: 'l' };
    case 'e':
      return typeof v.i === 'number' && Number.isInteger(v.i) && v.i >= 0 && v.i < EMOTES.length ? { t: 'e', i: v.i } : null;
    default:
      return null;
  }
};

/** Check a message that arrived on the channel. Anything unexpected is dropped, never trusted. */
export const parseLiveMsg = (v: unknown): LiveMsg | null => {
  if (!isRecord(v) || !slot(v.p)) return null;
  const p = v.p;
  switch (v.t) {
    case 's':
      return unpackState(v.d) ? { t: 's', p, d: String(v.d) } : null;
    case 'j':
      return text(v.n, 40) ? { t: 'j', p, n: v.n, ...(v.tm === 'up' || v.tm === 'down' ? { tm: v.tm } : {}), ...(text(v.sk, 24) ? { sk: v.sk } : {}), ...(v.w === true ? { w: true } : {}) } : null;
    case 'x':
      return { t: 'x', p };
    case 'd':
    case 'n':
    case 'l':
    case 'e': {
      const e = parseLiveEvent(v);
      return e ? { ...e, p } : null;
    }
    default:
      return null;
  }
};
