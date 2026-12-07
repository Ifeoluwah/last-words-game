import { reddit } from '@devvit/web/server';
import { dailyTitle } from '../../shared/daily.ts';
import { addDays, dayNumber, utcDay } from '../../shared/day.ts';
import { formatTotal, resultLine } from '../../shared/team.ts';
import { getLaunchDay, registerPost } from './days.ts';
import { K } from './keys.ts';
import { ruleFor } from './rule.ts';
import { yesterdayResult } from './team.ts';
import { devvitStore as store } from './store.ts';

/** Put yesterday's team result under the new post. A failure here must never stop the post itself. */
const announceYesterday = async (day: string, launchDay: string, postId: PostId): Promise<void> => {
  try {
    const r = await yesterdayResult(store, day);
    if (!r) return;
    const line = resultLine(dayNumber(addDays(day, -1), launchDay), r.winner, true);
    await reddit.submitComment({ id: postId, text: `${line} (${formatTotal(r.totals.up)} up, ${formatTotal(r.totals.down)} down)` });
  } catch (e) {
    console.warn('team result comment failed', e);
  }
};

type PostId = Awaited<ReturnType<typeof reddit.submitCustomPost>>['id'];
export type CreateResult = { created: true; postId: string } | { created: false; reason: string; postId?: string };

/** Create today's post unless one already exists. Safe to call from the scheduler and the mod menu. */
export const createDailyPost = async (day: string = utcDay()): Promise<CreateResult> => {
  const existing = await store.get(K.postForDay(day));
  if (existing && existing !== 'pending') return { created: false, reason: 'exists', postId: existing };
  // Claim the day so two concurrent callers cannot both post.
  const claimed = await store.setNX(K.postForDay(day), 'pending', 300);
  if (!claimed) return { created: false, reason: 'in-progress' };
  try {
    const launchDay = await getLaunchDay(store, day);
    // The rule is fixed now: a champion's pick made after this is refused (see rule.ts), so the title stays true.
    const rule = await ruleFor(store, day);
    const post = await reddit.submitCustomPost({ title: dailyTitle(dayNumber(day, launchDay), rule.modifier, rule.chosenBy) });
    await registerPost(store, day, post.id);
    await announceYesterday(day, launchDay, post.id);
    return { created: true, postId: post.id };
  } catch (e) {
    await store.del(K.postForDay(day));
    throw e;
  }
};

/** A title from a form field, or null when it is empty, not text, or too long for Reddit. */
export const cleanTitle = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const t = raw.replace(/\s+/g, ' ').trim();
  return t.length >= 1 && t.length <= 300 ? t : null;
};

/** A playable post with a mod's own title. No duplicate check; it plays the same day as any unregistered post (today). */
export const createPlainPost = async (title: string): Promise<{ id: string }> => {
  const post = await reddit.submitCustomPost({ title });
  return { id: post.id };
};