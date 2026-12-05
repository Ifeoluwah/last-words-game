import { context, reddit } from '@devvit/web/server';
import { dayNumber } from '../../shared/day.ts';
import type { LevelConfig } from '../../shared/types.ts';
import { getLaunchDay, getPostDay, levelForDay } from './days.ts';
import { devvitStore } from './store.ts';

export type RequestInfo = {
  postId: `t3_${string}`;
  /** Undefined for logged-out users. Always from Devvit context, never the client. */
  userId: string | undefined;
  username: string;
  day: string;
  launchDay: string;
  dayNumber: number;
  level: LevelConfig;
};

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
