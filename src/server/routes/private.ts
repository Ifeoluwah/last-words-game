import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type { ApiError } from '../../shared/api.ts';
import { getCareer, getEquipped, unlockedFor } from '../core/career.ts';
import { getPostDay } from '../core/days.ts';
import { handleFriend, isFriendAction } from '../core/privateApi.ts';
import { devvitStore as store } from '../core/store.ts';
import { relay } from './live.ts';

/** "Play with a friend": every call is a POST to /api/private/<action>; the logic is in core/privateApi.ts. */
export const friends = new Hono();

const refuse = (message: string, code: ApiError['code'] = 'bad_request'): ApiError => ({ status: 'error', code, message });

friends.post('/private/*', async (c) => {
  try {
    const action = c.req.path.replace(/^.*\/private\//, '');
    if (!isFriendAction(action)) return c.json(refuse('Unknown call.', 'not_found'), 404);
    const { postId, userId } = context;
    if (!postId || !userId) return c.json(refuse('Log in to play with a friend.', 'forbidden'), 401);
    const day = await getPostDay(store, postId);
    const profile = async (): Promise<{ username: string; skin: string }> => {
      const username = (await reddit.getCurrentUsername()) ?? 'Redditor';
      const skin = await getEquipped(store, userId, await unlockedFor(store, userId, await getCareer(store, userId, day)));
      return { username, skin };
    };
    const body: unknown = await c.req.json().catch(() => null);
    const r = await handleFriend(store, { userId, day, profile }, action, body);
    if (r.relay) await relay(r.relay.space, r.relay.room, r.relay.msg);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  } catch (e) {
    console.error('private call failed', e);
    return c.json(refuse('Friend rooms are unavailable right now.', 'server'), 500);
  }
});
