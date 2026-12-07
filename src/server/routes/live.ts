import { Hono } from 'hono';
import { context, realtime } from '@devvit/web/server';
import type { ApiError, LiveJoinResponse } from '../../shared/api.ts';
import { liveChannel } from '../../shared/live.ts';
import type { LiveMsg } from '../../shared/live.ts';
import { getEquipped, getCareer, unlockedFor } from '../core/career.ts';
import { getPostDay } from '../core/days.ts';
import { joinRoom, leaveRoom, postEvent, postState } from '../core/live.ts';
import { logFull, logJoin, noteRelay } from '../core/liveLog.ts';
import { allow } from '../core/ratelimit.ts';
import { getRequestInfo } from '../core/request.ts';
import { devvitStore as store } from '../core/store.ts';
import { getTeam, wasWinner } from '../core/team.ts';

export const live = new Hono();

const refuse = (message: string, code: ApiError['code'] = 'bad_request'): ApiError => ({ status: 'error', code, message });
const readJson = async (c: { req: { json: () => Promise<unknown> } }): Promise<unknown> => c.req.json().catch(() => null);

/** Send to the room's channel. A failed send is logged and reported, never thrown at the player. */
export const relay = async (day: string, room: number, msg: LiveMsg): Promise<boolean> => {
  const channel = liveChannel(day, room);
  try {
    await realtime.send(channel, msg);
    noteRelay(channel, msg.t, true);
    return true;
  } catch (e) {
    console.warn('realtime send failed', channel, e);
    noteRelay(channel, msg.t, false);
    return false;
  }
};

/** The hot path (4 posts a second per player) uses only the request context and Redis: no Reddit API calls. */
const who = async (): Promise<{ day: string; userId: string } | null> => {
  const { postId, userId } = context;
  if (!postId || !userId) return null;
  return { day: await getPostDay(store, postId), userId };
};

live.post('/live/join', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info?.userId) return c.json(refuse('Log in to play with others.', 'forbidden'), 401);
    const career = await getCareer(store, info.userId, info.day);
    const skin = await getEquipped(store, info.userId, await unlockedFor(store, info.userId, career));
    const joined = await joinRoom(store, info.day, info.userId, {
      username: info.username,
      team: await getTeam(store, info.day, info.userId),
      skin,
      winner: await wasWinner(store, info.day, info.userId),
    });
    if (!joined) {
      logFull(info.day);
      return c.json<LiveJoinResponse>({ room: null, pid: 0, channel: '', players: [] });
    }
    logJoin(liveChannel(info.day, joined.room), joined.pid, joined.players.length);
    await relay(info.day, joined.room, joined.join);
    return c.json<LiveJoinResponse>({ room: joined.room, pid: joined.pid, channel: liveChannel(info.day, joined.room), players: joined.players });
  } catch (e) {
    console.error('live join failed', e);
    return c.json(refuse('Live play is unavailable.', 'server'), 500);
  }
});

live.post('/live/state', async (c) => {
  try {
    const w = await who();
    if (!w) return c.json(refuse('Not signed in.', 'forbidden'), 401);
    if (!(await allow(store, w.userId, 'live'))) return c.json(refuse('Slow down.', 'rate_limited'), 429);
    const r = await postState(store, w.day, w.userId, await readJson(c));
    if (!r) return c.json(refuse('Not in that room.'), 400);
    return c.json({ ok: await relay(w.day, r.room, r.msg) });
  } catch (e) {
    console.error('live state failed', e);
    return c.json(refuse('Live play is unavailable.', 'server'), 500);
  }
});

live.post('/live/event', async (c) => {
  try {
    const w = await who();
    if (!w) return c.json(refuse('Not signed in.', 'forbidden'), 401);
    if (!(await allow(store, w.userId, 'live'))) return c.json(refuse('Slow down.', 'rate_limited'), 429);
    const r = await postEvent(store, w.day, w.userId, await readJson(c));
    if (!r) return c.json({ ok: false });
    return c.json({ ok: await relay(w.day, r.room, r.msg) });
  } catch (e) {
    console.error('live event failed', e);
    return c.json(refuse('Live play is unavailable.', 'server'), 500);
  }
});

live.post('/live/leave', async (c) => {
  try {
    const w = await who();
    if (!w) return c.json({ ok: false });
    const r = await leaveRoom(store, w.day, w.userId, await readJson(c));
    if (r) await relay(w.day, r.room, r.msg);
    return c.json({ ok: true });
  } catch (e) {
    console.error('live leave failed', e);
    return c.json({ ok: false });
  }
});
