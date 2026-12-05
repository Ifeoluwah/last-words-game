import { Hono } from 'hono';
import type { ApiError, GateResponse } from '../../shared/api.ts';
import { getRequestInfo } from '../core/request.ts';
import { buildInit, buildSplash, gateIsOpen } from '../core/snapshot.ts';
import { getStats } from '../core/stats.ts';
import { devvitStore as store } from '../core/store.ts';
import { daily } from './daily.ts';
import { live } from './live.ts';
import { social } from './social.ts';
import { play } from './play.ts';

export const api = new Hono();

const noPost = (): ApiError => ({ status: 'error', code: 'bad_request', message: 'postId is required' });
const crash = (e: unknown): ApiError => ({
  status: 'error',
  code: 'server',
  message: e instanceof Error ? e.message : 'Unknown error',
});

api.route('/', play);
api.route('/', daily);
api.route('/', social);
api.route('/', live);

api.get('/init', async (c) => {
  try {
    const info = await getRequestInfo();
    return info ? c.json(await buildInit(store, info)) : c.json(noPost(), 400);
  } catch (e) {
    console.error('init failed', e);
    return c.json(crash(e), 500);
  }
});

api.get('/splash', async (c) => {
  try {
    const info = await getRequestInfo();
    return info ? c.json(await buildSplash(store, info)) : c.json(noPost(), 400);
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
    return c.json<GateResponse>({ deaths: stats.deaths, gateOpen: gateIsOpen(info.level, stats.deaths) });
  } catch (e) {
    return c.json(crash(e), 500);
  }
});
