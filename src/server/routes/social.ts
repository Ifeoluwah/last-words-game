import { Hono } from 'hono';
import { reddit } from '@devvit/web/server';
import type { ApiError, GhostKillResponse, RulePickResponse } from '../../shared/api.ts';
import { markTutorialDone } from '../core/tutorial.ts';
import { getRequestInfo } from '../core/request.ts';
import { chooseRule } from '../core/rule.ts';
import { chooseSkin, chooseTeam, clearGhostKills, postRun, reportGhostKill } from '../core/social.ts';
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

/** Yesterday's champion picks tomorrow's rule (the server checks it really is them, and only once). */
social.post('/rule', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json(noPost(), 400);
    const r = await chooseRule(store, info.day, info.userId, await readJson(c));
    return r.ok ? c.json<RulePickResponse>(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('rule pick failed', e);
    return c.json(oops('Could not save your choice.'), 500);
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
