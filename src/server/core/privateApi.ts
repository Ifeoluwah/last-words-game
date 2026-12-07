import type { LiveJoinResponse } from '../../shared/api.ts';
import { liveChannel } from '../../shared/live.ts';
import type { LiveMsg } from '../../shared/live.ts';
import { isRecord } from '../../shared/validate.ts';
import { joinRoom, leaveRoom, postEvent, postState } from './live.ts';
import { logJoin } from './liveLog.ts';
import { createRoom, joinPrivate, leavePrivate, liveSpaceFor, postResult, rematch, roomStatus, setMode, startMatch } from './privateRoom.ts';
import type { FriendProfile } from './privateRoom.ts';
import { allow } from './ratelimit.ts';
import type { Result } from './result.ts';
import type { Store } from './storeTypes.ts';

/** Who is asking. The profile (a Reddit API call) is only fetched by the calls that need it. */
export type FriendCaller = { userId: string; day: string; profile: () => Promise<FriendProfile> };

/** What the route sends back, and the realtime message to relay (on `space`'s channel), if any. */
export type FriendReply = { status: number; body: unknown; relay?: { space: string; room: number; msg: LiveMsg } };

export const FRIEND_ACTIONS = ['create', 'join', 'status', 'mode', 'start', 'rematch', 'result', 'leave', 'live/join', 'live/state', 'live/event', 'live/leave'] as const;
export type FriendAction = (typeof FRIEND_ACTIONS)[number];
export const isFriendAction = (v: string): v is FriendAction => FRIEND_ACTIONS.some((a) => a === v);

const reply = <T>(r: Result<T>): FriendReply => (r.ok ? { status: 200, body: r.value } : { status: r.status, body: r.error });
const refuse = (status: number, message: string): FriendReply => ({ status, body: { status: 'error', code: status === 429 ? 'rate_limited' : 'bad_request', message } });

/** The live part of a friend match: the ordinary live layer, in the match's own namespace. */
const live = async (store: Store, c: FriendCaller, action: FriendAction, body: Record<string, unknown>, now: number): Promise<FriendReply> => {
  const space = await liveSpaceFor(store, c.userId, body.code);
  if (!space) return refuse(400, 'No match running.');
  if (action === 'live/join') {
    const p = await c.profile();
    const joined = await joinRoom(store, space, c.userId, { username: p.username, team: null, skin: p.skin, winner: false }, now);
    if (!joined) return { status: 200, body: { room: null, pid: 0, channel: '', players: [] } satisfies LiveJoinResponse };
    logJoin(liveChannel(space, joined.room), joined.pid, joined.players.length);
    const res: LiveJoinResponse = { room: joined.room, pid: joined.pid, channel: liveChannel(space, joined.room), players: joined.players };
    return { status: 200, body: res, relay: { space, room: joined.room, msg: joined.join } };
  }
  const fn = action === 'live/state' ? postState : action === 'live/event' ? postEvent : leaveRoom;
  const r = await fn(store, space, c.userId, body, now);
  if (!r) return action === 'live/state' ? refuse(400, 'Not in that match.') : { status: 200, body: { ok: false } };
  return { status: 200, body: { ok: true }, relay: { space, room: r.room, msg: r.msg } };
};

/** Every /api/private/* call, for the Devvit route and the local test server alike. */
export const handleFriend = async (store: Store, c: FriendCaller, action: FriendAction, raw: unknown, now: number = Date.now()): Promise<FriendReply> => {
  const body = isRecord(raw) ? raw : {};
  const limit = action.startsWith('live/') ? 'live' : 'private';
  if (!(await allow(store, c.userId, limit, now))) return refuse(429, 'Slow down.');
  switch (action) {
    case 'create':
      return reply(await createRoom(store, c.day, c.userId, await c.profile(), now));
    case 'join':
      return reply(await joinPrivate(store, c.userId, await c.profile(), body.code, now));
    case 'status':
      return reply(await roomStatus(store, c.userId, body.code, now));
    case 'mode':
      return reply(await setMode(store, c.userId, body.code, body.mode, now));
    case 'start':
      return reply(await startMatch(store, c.userId, body.code, now));
    case 'rematch':
      return reply(await rematch(store, c.userId, body.code, now));
    case 'result':
      return reply(await postResult(store, c.userId, body.code, body.match, body.score, now));
    case 'leave':
      return reply(await leavePrivate(store, c.userId, body.code, now));
    default:
      return live(store, c, action, body, now);
  }
};
