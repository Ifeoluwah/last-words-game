import { Hono } from 'hono';
import type { ApiError } from '../../shared/api.ts';
import { buildDaily } from '../core/daily.ts';
import { getRequestInfo } from '../core/request.ts';

export const daily = new Hono();

daily.get('/daily', async (c) => {
  try {
    const info = await getRequestInfo();
    if (!info) return c.json<ApiError>({ status: 'error', code: 'bad_request', message: 'postId is required' }, 400);
    return c.json(buildDaily(info));
  } catch (e) {
    console.error('daily failed', e);
    return c.json<ApiError>({ status: 'error', code: 'server', message: 'Could not load today.' }, 500);
  }
});
