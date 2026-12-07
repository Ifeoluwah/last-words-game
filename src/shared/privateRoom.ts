import { isRecord } from './validate.ts';

/** Every number "Play with a friend" depends on, in one place. */
export const PRIVATE = {
  /** Two players: you and your friend. */
  players: 2,
  codeLength: 4,
  /** Letters only, and no O or I (so no mix-up with 0 or 1, which are never used either). */
  alphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  /** A code is good for this long from when it was made, while the room waits for a friend. */
  codeSeconds: 300,
  /** In the last this-many seconds of a code, the waiting screen offers "New code". */
  renewSeconds: 30,
  /** With both players in, the room stays open this long after the last poll (polls keep it open until the match). */
  pairedSeconds: 600,
  /** An expired code is remembered this much longer, so a late join is told it expired (not that it never existed). */
  expiredNoticeSeconds: 3600,
  /** After a match starts the room lives this much longer than the round, for results and a rematch. */
  afterRoundSeconds: 300,
  /** How often the popover (and the match summary) asks the server what the room is doing. */
  pollMs: 1000,
  /** Friend matches running at once, across the subreddit. Each uses about 9 realtime messages a second (see live.ts). */
  maxActive: 4,
  /** After this long without your friend's score, the summary says it is waiting for them to finish. */
  resultWaitSeconds: 8,
  /** Tries at finding a free code before giving up. */
  codeTries: 8,
} as const;

export type PrivateMode = 'coop' | 'rivalry';

/** One player in the lobby, as the other player sees them. */
export type PrivatePlayer = { n: string; sk?: string };

/** What GET /api/private/status (and every other private call) answers. */
export type PrivateStatus = {
  code: string;
  /** Your slot: 1 is the host, 2 the friend who joined. */
  you: 1 | 2;
  host: PrivatePlayer;
  guest: PrivatePlayer | null;
  mode: PrivateMode;
  /** Matches started so far; a new number means "start now". */
  match: number;
  /** Final scores of the current match, by slot, once each player has sent theirs. */
  results: { 1?: number; 2?: number };
  /** The host left: the room is closed. */
  closed: boolean;
  /** While waiting for a friend: seconds left on the code (0 once it has expired). Null once both are in. */
  expiresIn: number | null;
  /** Who is in the lobby for the next match, by slot. Before the first match, everyone in the room; after one, whoever pressed Rematch. */
  back: { 1: boolean; 2: boolean };
};

export const EXPIRED_MESSAGE = 'That code has expired. Ask your friend for a new one.';

/** Capitals only, other characters dropped, cut to four. "ab-c d" becomes "ABCD". */
export const normalizeCode = (raw: string): string =>
  raw
    .toUpperCase()
    .split('')
    .filter((c) => PRIVATE.alphabet.includes(c))
    .join('')
    .slice(0, PRIVATE.codeLength);

export const isCode = (v: unknown): v is string => typeof v === 'string' && v.length === PRIVATE.codeLength && normalizeCode(v) === v;

/** A random code from `rand` (0..1). */
export const makeCode = (rand: () => number): string => {
  let out = '';
  for (let i = 0; i < PRIVATE.codeLength; i++) out += PRIVATE.alphabet[Math.floor(rand() * PRIVATE.alphabet.length)] ?? 'A';
  return out;
};

/** The live-layer namespace of one match: its own Redis room and its own realtime channel. */
export const matchSpace = (code: string, match: number): string => `p${code}${match}`;

const isPlayer = (v: unknown): v is PrivatePlayer => isRecord(v) && typeof v.n === 'string' && (v.sk === undefined || typeof v.sk === 'string');

export const isPrivateStatus = (v: unknown): v is PrivateStatus =>
  isRecord(v) &&
  isCode(v.code) &&
  (v.you === 1 || v.you === 2) &&
  isPlayer(v.host) &&
  (v.guest === null || isPlayer(v.guest)) &&
  (v.mode === 'coop' || v.mode === 'rivalry') &&
  typeof v.match === 'number' &&
  isRecord(v.results) &&
  typeof v.closed === 'boolean' &&
  (v.expiresIn === null || typeof v.expiresIn === 'number') &&
  isRecord(v.back) &&
  typeof v.back[1] === 'boolean' &&
  typeof v.back[2] === 'boolean';
