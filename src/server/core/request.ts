import { context, reddit } from '@devvit/web/server';
import { dayNumber } from '../../shared/day.ts';
import { getLaunchDay, getPostDay } from './days.ts';
import { devvitStore } from './store.ts';

/** Who is asking and which day their post belongs to. Built from Devvit context. */
export type PostInfo = {
  userId: string | undefined;
  username: string;
  day: string;
  launchDay: string;
  dayNumber: number;
};

export type RequestInfo = PostInfo & { postId: `t3_${string}` };

/** Resolve who is asking and which day the post belongs to. Returns null without a post. */
export const getRequestInfo = async (): Promise<RequestInfo | null> => {
  const { postId, userId } = context;
  if (!postId) return null;
  const day = await getPostDay(devvitStore, postId);
  const launchDay = await getLaunchDay(devvitStore);
  const username = userId ? ((await reddit.getCurrentUsername()) ?? 'anonymous') : 'anonymous';
  return { postId, userId, username, day, launchDay, dayNumber: dayNumber(day, launchDay) };
};
