import { modifierById, modifierFor, ruleOptions } from '../../shared/daily.ts';
import type { DailyModId, DailyModifier } from '../../shared/daily.ts';
import { addDays } from '../../shared/day.ts';
import { isRecord } from '../../shared/validate.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Result } from './result.ts';
import { yesterdaysChampion } from './runs.ts';
import type { Store } from './storeTypes.ts';

/** A day's rule, and who chose it (null: the usual rule from the date). */
export type DayRule = { modifier: DailyModifier; chosenBy: string | null };

const parseChoice = (raw: string | undefined): { id: DailyModId; by: string } | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!isRecord(v) || typeof v.id !== 'string' || typeof v.by !== 'string') return null;
    const m = modifierById(v.id);
    return m ? { id: m.id, by: v.by } : null;
  } catch {
    return null;
  }
};

/** The rule for `day`: what yesterday's champion chose for it, or (no choice) the usual one from the date. */
export const ruleFor = async (store: Store, day: string): Promise<DayRule> => {
  const c = parseChoice(await store.get(K.ruleChoice(day)));
  const chosen = c ? modifierById(c.id) : undefined;
  return chosen && c ? { modifier: chosen, chosenBy: c.by } : { modifier: modifierFor(day), chosenBy: null };
};

/**
 * What today's champion may pick for tomorrow: three rules, or null when you are not yesterday's #1, have already
 * picked, or tomorrow's post is already up (too late: tomorrow keeps its usual rule).
 */
export const pickFor = async (store: Store, day: string, userId: string | undefined): Promise<DailyModId[] | null> => {
  if (!userId) return null;
  const champ = await yesterdaysChampion(store, day);
  if (!champ || champ.userId !== userId) return null;
  const tomorrow = addDays(day, 1);
  if ((await store.get(K.ruleChoice(tomorrow))) !== undefined) return null;
  if ((await store.get(K.postForDay(tomorrow))) !== undefined) return null;
  return ruleOptions(day);
};

const refuse = (status: 400 | 401 | 403 | 429, message: string): Result<never> => ({
  ok: false,
  status,
  error: { status: 'error', code: status === 429 ? 'rate_limited' : status === 400 ? 'bad_request' : 'forbidden', message },
});

/** Yesterday's champion picks tomorrow's rule, from today's three. Only the real champion, once. */
export const chooseRule = async (store: Store, day: string, userId: string | undefined, body: unknown): Promise<Result<{ day: string; rule: DailyModId }>> => {
  if (!userId) return refuse(401, 'Log in to choose.');
  const champ = await yesterdaysChampion(store, day);
  if (!champ || champ.userId !== userId) return refuse(403, "Only yesterday's champion can choose tomorrow's rule.");
  const id = isRecord(body) && typeof body.rule === 'string' ? body.rule : '';
  const pick = ruleOptions(day).find((r) => r === id);
  if (!pick) return refuse(400, 'Pick one of the three rules.');
  const tomorrow = addDays(day, 1);
  if ((await store.get(K.postForDay(tomorrow))) !== undefined) return refuse(400, "Tomorrow's post is already up.");
  const saved = await store.setNX(K.ruleChoice(tomorrow), JSON.stringify({ id: pick, by: champ.username }), TTL_SECONDS);
  if (!saved) return refuse(429, 'You already chose tomorrow’s rule.');
  console.log(`rule for ${tomorrow}: ${pick}, chosen by u/${champ.username}`);
  return { ok: true, value: { day: tomorrow, rule: pick } };
};
