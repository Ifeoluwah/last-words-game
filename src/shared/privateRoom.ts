import { isRecord } from './validate.ts';

/** Every number "Play with a friend" depends on, in one place. */
export const PRIVATE = {
  /** Two players: you and your friend. */
  players: 2,
  codeLength: 4,
  /** Letters only, and no O or I (so no mix-up with 0 or 1, which are never used either). */
  alphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  /** A lobby nobody polls for this long is gone, and its code is free again. */
  lobbySeconds: 90,
  /** After a match starts the room lives this much longer than the round, for results and a rematch. */
  afterRoundSeconds: 300,
  /** The host gives up waiting for a friend after this long. */
  joinWaitSeconds: 60,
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
};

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
  typeof v.closed === 'boolean';
