import level001 from './starters/level-001.json' with { type: 'json' };
import level002 from './starters/level-002.json' with { type: 'json' };
import level003 from './starters/level-003.json' with { type: 'json' };
import level004 from './starters/level-004.json' with { type: 'json' };
import { CAUSES } from '../types.ts';
import type { Grave } from '../types.ts';
import { isFiniteNumber, isRecord, parseCause } from '../validate.ts';

/** The app account that "writes" starter graves. Never a fake user. */
export const APP_USERNAME = 'last-words-game';

export const STARTER_PREFIX = 'starter-';

export const isStarterId = (id: string): boolean => id.startsWith(STARTER_PREFIX);

/** One row of a starter file. `kind` is only a note for whoever edits the file. */
export type StarterRow = { x: number; y: number; text: string; cause: Grave['cause']; kind: 'tip' | 'lie' };

const parseRow = (v: unknown, where: string): StarterRow => {
  if (!isRecord(v)) throw new Error(`${where} must be an object`);
  const cause = parseCause(v.cause);
  if (!isFiniteNumber(v.x) || !isFiniteNumber(v.y) || typeof v.text !== 'string' || !cause) {
    throw new Error(`${where} needs numeric x, y, text and a cause from ${CAUSES.join('/')}`);
  }
  if (v.kind !== 'tip' && v.kind !== 'lie') throw new Error(`${where}.kind must be "tip" or "lie"`);
  return { x: v.x, y: v.y, text: v.text, cause, kind: v.kind };
};

export const parseStarters = (input: unknown, where: string): StarterRow[] => {
  if (!Array.isArray(input)) throw new Error(`${where} must be an array`);
  return input.map((row, i) => parseRow(row, `${where}[${i}]`));
};

/** Starter graves per level id. Edit the JSON in ./starters to change them. */
export const STARTER_ROWS: Record<string, StarterRow[]> = {
  'level-001': parseStarters(level001, 'level-001 starters'),
  'level-002': parseStarters(level002, 'level-002 starters'),
  'level-003': parseStarters(level003, 'level-003 starters'),
  'level-004': parseStarters(level004, 'level-004 starters'),
};

/** The game's own graves for a level. They exist on every day, are not stored, and cannot be voted on. */
export const startersFor = (levelId: string): Grave[] =>
  (STARTER_ROWS[levelId] ?? []).map((r, i) => ({
    id: `${STARTER_PREFIX}${levelId}-${i}`,
    username: APP_USERNAME,
    x: r.x,
    y: r.y,
    text: r.text,
    score: 0,
    createdAt: 0,
    cause: r.cause,
    official: true,
  }));
