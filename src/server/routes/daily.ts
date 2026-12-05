import { Hono } from 'hono';
import type { ApiError } from '../../shared/api.ts';
import { startRound, submitRound } from '../core/board.ts';
import { pickRuns, yesterdaysChampion } from '../core/runs.ts';
import { buildDaily } from '../core/daily.ts';
import { recordMission } from '../core/mission.ts';
import { devvitStore as store } from '../core/store.ts';
import { getRequestInfo } from '../core/request.ts';

export const daily = new Hono();

daily.get('/daily', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json<ApiError>({ status: 'error', code: 'bad_request', message: 'postId is required' }, 400);
    return c.json(await buildDaily(store, info));
  } catch (e) {
    console.error('daily failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not load today.' }, 500);
  }
});

daily.post('/mission', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json<ApiError>({ status: 'error', code: 'bad_request', message: 'postId is required' }, 400);
    const body: unknown = await c.req.json().catch(() => null);
    const r = await recordMission(store, info.day, { userId: info.userId, username: info.username }, body);
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('mission failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not save the mission.' }, 500);
  }
});

daily.post('/round-start', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json<ApiError>({ status: 'error', code: 'bad_request', message: 'postId is required' }, 400);
    await startRound(store, info.userId);
    return c.json({ ok: true });
  } catch (e) {
    console.error('round-start failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not start the round.' }, 500);
  }
});

/** A round ended: validate it and keep it if it is your best of the day. */
daily.post('/round', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json<ApiError>({ status: 'error', code: 'bad_request', message: 'postId is required' }, 400);
    const body: unknown = await c.req.json().catch(() => null);
    const r = await submitRound(store, info.day, { userId: info.userId, username: info.username }, body);
    return r.ok ? c.json(r.value) : c.json(r.error, r.status);
  } catch (e) {
    console.error('round failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not save the round.' }, 500);
  }
});

/** A handful of the day's best runs, to replay as ghost snakes. */
daily.get('/runs', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json<ApiError>({ status: 'error', code: 'bad_request', message: 'postId is required' }, 400);
    const champ = await yesterdaysChampion(store, info.day);
    return c.json({ runs: await pickRuns(store, info.day, info.userId, 8), champion: champ ? { username: champ.username, run: champ.run } : null });
  } catch (e) {
    console.error('runs failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not load ghosts.' }, 500);
  }
});
