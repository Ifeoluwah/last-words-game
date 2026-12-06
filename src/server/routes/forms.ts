import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { addDays, utcDay } from '../../shared/day.ts';
import { getPostDay } from '../core/days.ts';
import { removeGrave } from '../core/graves.ts';
import { devvitStore as store } from '../core/store.ts';
import { createPlainPost, cleanTitle } from '../core/post.ts';
import { wipePostDay } from './menu.ts';

export const forms = new Hono();

const toast = (text: string): UiResponse => ({ showToast: text });

forms.post('/remove-grave', async (c) => {
  const body: unknown = await c.req.json();
  const raw = typeof body === 'object' && body !== null && 'graveId' in body ? body.graveId : undefined;
  const id = typeof raw === 'string' ? raw.trim().replace(/^#/, '') : '';
  if (!/^[a-z0-9]{3,40}$/.test(id)) return c.json<UiResponse>(toast('That is not a valid grave id.'));
  const today = utcDay();
  const days = [...new Set([await getPostDay(store, context.postId), today, addDays(today, -1)])];
  for (const day of days) {
    if (await removeGrave(store, day, id)) return c.json<UiResponse>(toast(`Removed grave ${id} (${day}).`));
  }
  return c.json<UiResponse>(toast('No grave with that id.'));
});

forms.post('/wipe-day', async (c) => {
  const body: unknown = await c.req.json();
  const confirmed = typeof body === 'object' && body !== null && 'confirm' in body && body.confirm === true;
  if (!confirmed) return c.json<UiResponse>(toast('Nothing wiped. Tick the box to confirm.'));
  const n = await wipePostDay();
  return c.json<UiResponse>(toast(`Wiped ${n} graves.`));
});

forms.post('/create-post', async (c) => {
  const body: unknown = await c.req.json();
  const raw = typeof body === 'object' && body !== null && 'title' in body ? body.title : undefined;
  const title = cleanTitle(raw);
  if (!title) return c.json<UiResponse>(toast('Enter a title (up to 300 characters).'));
  try {
    const post = await createPlainPost(title);
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}` });
  } catch (e) {
    console.error(`create post failed: ${e}`);
    return c.json<UiResponse>(toast('Could not create the post.'), 400);
  }
});