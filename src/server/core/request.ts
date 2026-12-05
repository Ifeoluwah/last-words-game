import { context, reddit } from '@devvit/web/server';
import { dayNumber } from '../../shared/day.ts';
import { getLaunchDay, getPostDay, levelForDay } from './days.ts';
import type { PostInfo } from './snapshot.ts';
import { devvitStore } from './store.ts';

export type RequestInfo = PostInfo & { postId: `t3_${string}` };

/** Resolve who is asking and which day/level the post belongs to. Returns null without a post. */
export const getRequestInfo = async (): Promise<RequestInfo | null> => {
  const { postId, userId } = context;
  if (!postId) return null;
  const day = await getPostDay(devvitStore, postId);
  const launchDay = await getLaunchDay(devvitStore);
  const username = userId ? ((await reddit.getCurrentUsername()) ?? 'anonymous') : 'anonymous';
  return {
    postId,
    userId,
    username,
    day,
    launchDay,
    dayNumber: dayNumber(day, launchDay),
    level: levelForDay(day, launchDay),
  };
};
