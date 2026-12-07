import { addDays, dayNumber } from '../../shared/day.ts';
import { TUNING } from '../../shared/snake/tuning.ts';
import { formatTotal, resultLine } from '../../shared/team.ts';
import { K } from './keys.ts';
import { ruleFor } from './rule.ts';
import { loadRun } from './runs.ts';
import type { Store } from './storeTypes.ts';
import { yesterdayResult } from './team.ts';

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** Whose ghost killed the most Redditors on `day`, and how many. */
const topHunter = async (store: Store, day: string): Promise<{ name: string; kills: number } | null> => {
  const all = await store.hGetAll(K.hunts(day));
  let best: { id: string; kills: number } | null = null;
  for (const [id, raw] of Object.entries(all)) {
    const kills = Math.max(0, Math.round(Number(raw) || 0));
    if (kills > 0 && (!best || kills > best.kills)) best = { id, kills };
  }
  if (!best) return null;
  const name = await store.hGet(K.names(day), best.id);
  return name ? { name, kills: best.kills } : null;
};

/**
 * The one comment the app posts under each day's post: yesterday in a few lines. Any line with nothing to say is left
 * out; with nothing at all, null (no comment).
 */
export const buildRecap = async (store: Store, day: string, launchDay: string): Promise<string | null> => {
  const yday = addDays(day, -1);
  const lines: string[] = [];
  const top = (await store.zTop(K.board(yday), 1))[0];
  const champ = top ? await store.hGet(K.names(yday), top.member) : undefined;
  if (top && champ) lines.push(`Yesterday's champion: u/${champ} with ${plural(Math.round(top.score), 'point', 'points')}`);
  const hunter = await topHunter(store, yday);
  if (hunter) lines.push(`Top ghost hunter: u/${hunter.name}'s ghost took down ${plural(hunter.kills, 'Redditor', 'Redditors')}`);
  // The Raid Boss is the champion's ghost: only if their run was kept, so it can really appear today.
  if (top && champ && (await loadRun(store, yday, top.member))) lines.push(`Today's Raid Boss: u/${champ}. Take them down for ${TUNING.raidBoss.lootMul}× loot`);
  const war = await yesterdayResult(store, day);
  if (war) lines.push(`${resultLine(dayNumber(yday, launchDay), war.winner, true)} (${formatTotal(war.totals.up)} up, ${formatTotal(war.totals.down)} down)`);
  const rule = await ruleFor(store, day);
  if (rule.chosenBy) lines.push(`Today's rule: ${rule.modifier.name}, chosen by u/${rule.chosenBy}`);
  return lines.length > 0 ? lines.join('\n\n') : null;
};
