import { Hono } from 'hono';
import type { ApiError, GateResponse, InitResponse, SplashResponse } from '../../shared/api.ts';
import { addDays } from '../../shared/day.ts';
import { modifierForDay } from '../../shared/day.ts';
import { toPublic } from '../core/graveCodec.ts';
import { listGraves, topGrave } from '../core/graves.ts';
import { K } from '../core/keys.ts';
import { getRequestInfo } from '../core/request.ts';
import { returnHook, getStreak } from '../core/retention.ts';
import { getStats } from '../core/stats.ts';
import { devvitStore as store } from '../core/store.ts';
import { myVotes } from '../core/votes.ts';
import { play } from './play.ts';

export const api = new Hono();

const noPost = (): ApiError => ({ status: 'error', code: 'bad_request', message: 'postId is required' });
const crash = (e: unknown): ApiError => ({
  status: 'error',
  code: 'server',
  message: e instanceof Error ? e.message : 'Unknown error',
});

api.route('/', play);

api.get('/init', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const { day, userId, level } = info;
    const [graves, stats, yesterday] = await Promise.all([
      listGraves(store, day),
      getStats(store, day),
      topGrave(store, addDays(day, -1)),
    ]);
    const gateOpen = !level.gate || stats.deaths >= level.gate.opensAtDeaths;
    const [votes, myGraveId, hook, streak, commented] = userId
      ? await Promise.all([
          myVotes(store, graves.map((g) => g.id), userId),
          store.hGet(K.userGrave(day), userId),
          returnHook(store, userId, day),
          getStreak(store, userId, day),
          store.hGet(K.commented(day), userId),
        ])
      : [{}, undefined, null, 0, undefined];
    return c.json<InitResponse>({
      day,
      dayNumber: info.dayNumber,
      postId: info.postId,
      level,
      graves: graves.map(toPublic),
      stats,
      ...(yesterday ? { yesterdayTopGrave: toPublic(yesterday) } : {}),
      modifier: modifierForDay(day),
      gateOpen,
      me: {
        username: info.username,
        loggedIn: Boolean(userId),
        ...(myGraveId ? { myGraveId } : {}),
        myVotes: votes,
        streak,
        ...(hook ? { hook } : {}),
        canComment: Boolean(userId) && !commented,
      },
    });
  } catch (e) {
    console.error('init failed', e);
    return c.json(crash(e), 500);
  }
});

api.get('/splash', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const { day, userId, level } = info;
    const [graves, stats, yesterday, hook] = await Promise.all([
      listGraves(store, day),
      getStats(store, day),
      topGrave(store, addDays(day, -1)),
      userId ? returnHook(store, userId, day) : Promise.resolve(null),
    ]);
    return c.json<SplashResponse>({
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
    });
  } catch (e) {
    console.error('splash failed', e);
    return c.json(crash(e), 500);
  }
});

api.get('/gate', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const stats = await getStats(store, info.day);
    const gate = info.level.gate;
    return c.json<GateResponse>({ deaths: stats.deaths, gateOpen: !gate || stats.deaths >= gate.opensAtDeaths });
  } catch (e) {
    return c.json(crash(e), 500);
  }
});
