import { Hono } from 'hono';
import { reddit } from '@devvit/web/server';
import type { ApiError, GhostKillResponse } from '../../shared/api.ts';
import { TAG_BOUNDS } from '../../shared/tags.ts';
import { recordDeath, recordVote } from '../core/play.ts';
import { markTutorialDone } from '../core/tutorial.ts';
import { getRequestInfo } from '../core/request.ts';
import { chooseSkin, chooseTeam, clearGhostKills, listTags, postRun, reportGhostKill } from '../core/social.ts';
import { devvitStore as store } from '../core/store.ts';

export const social = new Hono();

const noPost = (): ApiError => ({ status: 'error', code: 'bad_request', message: 'postId is required' });
const oops = (message: string): ApiError => ({ status: 'error', code: 'server', message });
const readJson = async (c: { req: { json: () => Promise<unknown> } }): Promise<unknown> => c.req.json().catch(() => null);

social.post('/team', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await chooseTeam(store, info.day, info.userId, await readJson(c));
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('team failed', e);
    return c.json(oops('Could not pick a team.'), 500);
  }
});

social.post('/skin', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await chooseSkin(store, info.day, info.userId, await readJson(c));
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('skin failed', e);
    return c.json(oops('Could not equip that skin.'), 500);
  }
});

social.post('/ghost-kill', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await reportGhostKill(store, info.day, info.userId, await readJson(c));
    return r.ok ? c.json<GhostKillResponse>(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('ghost-kill failed', e);
    return c.json(oops('Could not record that.'), 500);
  }
});

/** The title screen has shown the ghost kills: reset the counter. */
social.post('/ghost-kills/seen', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    await clearGhostKills(store, info.userId);
    return c.json({ ok: true });
  } catch (e) {
    console.error('seen failed', e);
    return c.json(oops('Could not reset.'), 500);
  }
});

/** "Post my run": a comment as the player, once a day, only from a button tap. */
social.post('/post-run', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await postRun(store, info.day, info.dayNumber, { userId: info.userId, username: info.username }, async (text) => {
      await reddit.submitComment({ id: info.postId, text, runAs: 'USER' });
    });
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('post-run failed', e);
    return c.json(oops('Could not post your run.'), 500);
  }
});

/** Leave last words where you died. Uses the same text rules, moderation and limits as ever. */
social.post('/last-words', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await recordDeath(store, info.day, TAG_BOUNDS, { userId: info.userId, username: info.username }, await readJson(c));
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('last-words failed', e);
    return c.json(oops('Could not save your message.'), 500);
  }
});

social.get('/tags', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    return c.json(await listTags(store, info.day, info.userId));
  } catch (e) {
    console.error('tags failed', e);
    return c.json(oops('Could not load messages.'), 500);
  }
});

/** Vote on a tag (the existing vote rules: one vote each, not on your own, rate limited). */
social.post('/tag-vote', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await recordVote(store, info.day, info.userId, await readJson(c));
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('tag-vote failed', e);
    return c.json(oops('Could not vote.'), 500);
  }
});
social.post('/tutorial/done', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    await markTutorialDone(store, info.userId);
    return c.json({ ok: true });
  } catch (e) {
    console.error('tutorial failed', e);
    return c.json(oops('Could not save that.'), 500);
  }
});
