import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import { createDailyPost } from '../core/post.ts';

export const scheduler = new Hono();

scheduler.post('/daily-post', async (c) => {
  try {
    const r = await createDailyPost();
    console.log('daily-post', JSON.stringify(r));
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (e) {
    console.error('daily-post failed', e);
    return c.json<TaskResponse>({ status: 'error' }, 500);
  }
});
