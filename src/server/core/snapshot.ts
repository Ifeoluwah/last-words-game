import type { InitResponse, SplashResponse } from '../../shared/api.ts';
import { addDays, modifierForDay } from '../../shared/day.ts';
import { startersFor } from '../../shared/levels/starters.ts';
import type { LevelConfig } from '../../shared/types.ts';
import { toPublic } from './graveCodec.ts';
import { listGraves, topGrave } from './graves.ts';
import { K } from './keys.ts';
import { getStreak, returnHook } from './retention.ts';
import { getStats } from './stats.ts';
import type { Store } from './storeTypes.ts';
import { myVotes } from './votes.ts';

/** Who is asking and which day/level their post belongs to. Built from Devvit context in `request.ts`. */
export type PostInfo = {
  postId: string;
  userId: string | undefined;
  username: string;
  day: string;
  launchDay: string;
  dayNumber: number;
  level: LevelConfig;
};

export const gateIsOpen = (level: LevelConfig, deaths: number): boolean =>
  !level.gate || deaths >= level.gate.opensAtDeaths;

export const buildInit = async (store: Store, info: PostInfo): Promise<InitResponse> => {
  const { day, userId, level } = info;
  const [graves, stats, yesterday] = await Promise.all([
    listGraves(store, day),
    getStats(store, day),
    topGrave(store, addDays(day, -1)),
  ]);
  const mine = userId
    ? await Promise.all([
        myVotes(store, graves.map((g) => g.id), userId),
        store.hGet(K.userGrave(day), userId),
        returnHook(store, userId, day),
        getStreak(store, userId, day),
        store.hGet(K.commented(day), userId),
      ])
    : null;
  const [votes, myGraveId, hook, streak, commented] = mine ?? [{}, undefined, null, 0, undefined];
  return {
    day,
    dayNumber: info.dayNumber,
    postId: info.postId,
    level,
    // The game's own starter graves go first so real graves draw on top of them.
    graves: [...startersFor(level.id), ...graves.map(toPublic)],
    stats,
    ...(yesterday ? { yesterdayTopGrave: toPublic(yesterday) } : {}),
    modifier: modifierForDay(day),
    gateOpen: gateIsOpen(level, stats.deaths),
    me: {
      username: info.username,
      loggedIn: Boolean(userId),
      ...(myGraveId ? { myGraveId } : {}),
      myVotes: votes,
      streak,
      ...(hook ? { hook } : {}),
      canComment: Boolean(userId) && !commented,
    },
  };
};

export const buildSplash = async (store: Store, info: PostInfo): Promise<SplashResponse> => {
  const { day, userId, level } = info;
  const [graves, stats, yesterday, hook] = await Promise.all([
    listGraves(store, day),
    getStats(store, day),
    topGrave(store, addDays(day, -1)),
    userId ? returnHook(store, userId, day) : Promise.resolve(null),
  ]);
  return {
    day,
    dayNumber: info.dayNumber,
    levelName: level.name,
    levelWidth: level.width,
    levelHeight: level.height,
    deaths: stats.deaths,
    clears: stats.clears,
    ...(yesterday ? { yesterdayTopGrave: toPublic(yesterday) } : {}),
    modifier: modifierForDay(day),
    heat: graves.map((g) => [g.x, g.y]),
    ...(hook ? { hook } : {}),
  };
};
