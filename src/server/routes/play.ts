import { Hono } from 'hono';
import { realtime, reddit } from '@devvit/web/server';
import type { ApiError, CommentResponse, VoteEvent } from '../../shared/api.ts';
import { voteChannel } from '../../shared/api.ts';
import { planEulogy } from '../core/eulogy.ts';
import { recordClear, recordDeath, recordVote } from '../core/play.ts';
import { getRequestInfo } from '../core/request.ts';
import { devvitStore as store } from '../core/store.ts';

export const play = new Hono();

const noPost = (): ApiError => ({ status: 'error', code: 'bad_request', message: 'postId is required' });

const readJson = async (c: { req: { json: () => Promise<unknown> } }): Promise<unknown> => {
  try {
    return await c.req.json();
  } catch {
    return null;
  }
};

play.post('/death', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await recordDeath(
      store,
      info.day,
      info.level,
      { userId: info.userId, username: info.username },
      await readJson(c),
    );
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('death failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not record death.' }, 500);
  }
});

play.post('/clear', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await recordClear(store, info.day, info.launchDay, await readJson(c));
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('clear failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not record clear.' }, 500);
  }
});

/** Posts the player's run as a comment, as the user. Only ever called from an explicit button tap. */
play.post('/comment', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    if (!info.userId) return c.json<ApiError>({ status: 'error', code: 'forbidden', message: 'Log in to comment.' }, 401);
    const plan = await planEulogy(store, info.day, info.dayNumber, info.userId, await readJson(c));
    if (!plan.ok) {
      return c.json<ApiError>(
        { status: 'error', code: plan.status === 429 ? 'rate_limited' : 'bad_request', message: plan.message },
        plan.status,
      );
    }
    await reddit.submitComment({ id: info.postId, text: plan.text, runAs: 'USER' });
    return c.json<CommentResponse>({ posted: true });
  } catch (e) {
    console.error('comment failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not post the comment.' }, 500);
  }
});

play.post('/vote', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await recordVote(store, info.day, info.userId, await readJson(c));
    if (!r.ok) return c.json(r.error, r.status);
    if (r.value.myVote !== 0) {
      const event: VoteEvent = { type: 'vote', graveId: r.value.graveId, score: r.value.score, dir: r.value.myVote };
      realtime.send(voteChannel(info.postId), event).catch((e: unknown) => console.warn('realtime send failed', e));
    }
    return c.json(r.value);
  } catch (e) {
    console.error('vote failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not vote.' }, 500);
  }
});
