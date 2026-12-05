import type { ModifierId } from './types.ts';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

/** UTC date `YYYY-MM-DD` for a timestamp (default: now). */
export const utcDay = (when: number | Date = Date.now()): string =>
  new Date(when).toISOString().slice(0, 10);

const dayToMs = (day: string): number => Date.parse(`${day}T00:00:00Z`);

export const isValidDay = (day: unknown): day is string =>
  typeof day === 'string' &&
  DAY_RE.test(day) &&
  !Number.isNaN(dayToMs(day)) &&
  utcDay(dayToMs(day)) === day;

export const addDays = (day: string, n: number): string => utcDay(dayToMs(day) + n * MS_PER_DAY);

export const dayDiff = (later: string, earlier: string): number =>
  Math.round((dayToMs(later) - dayToMs(earlier)) / MS_PER_DAY);

/** Day 1 is the launch day. */
export const dayNumber = (day: string, launchDay: string): number =>
  Math.max(1, dayDiff(day, launchDay) + 1);

/** Level index for a day: day 1 plays level 0, then cycles. */
export const levelIndexFor = (day: string, launchDay: string, levelCount: number): number =>
  (dayNumber(day, launchDay) - 1) % Math.max(1, levelCount);

/** Seconds since epoch at 00:00 UTC of that day. */
export const dayStartSec = (day: string): number => Math.floor(dayToMs(day) / 1000);

const MODIFIER_ROTATION: ModifierId[] = ['low-gravity', 'ice', 'inverted', 'pitch-black'];

/** Sunday (UTC) gets one global modifier, rotating weekly. Other days: none. */
export const modifierForDay = (day: string): ModifierId | null => {
  const ms = dayToMs(day);
  if (new Date(ms).getUTCDay() !== 0) return null;
  const week = Math.floor(ms / MS_PER_DAY / 7);
  return MODIFIER_ROTATION[week % MODIFIER_ROTATION.length] ?? null;
};
