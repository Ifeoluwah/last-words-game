import { Hono } from 'hono';
import type { ApiError } from '../../shared/api.ts';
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
