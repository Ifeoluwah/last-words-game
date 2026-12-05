import { reddit } from '@devvit/web/server';
import { dayNumber, utcDay } from '../../shared/day.ts';
import { getLaunchDay, levelForDay, registerPost } from './days.ts';
import { K } from './keys.ts';
import { devvitStore as store } from './store.ts';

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
    const level = levelForDay(day, launchDay);
    const post = await reddit.submitCustomPost({
      title: `Last Words — Day ${dayNumber(day, launchDay)}: ${level.name}`,
    });
    await registerPost(store, day, post.id);
    return { created: true, postId: post.id };
  } catch (e) {
    await store.del(K.postForDay(day));
    throw e;
  }
};
