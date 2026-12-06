import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { cleanTitle, createPlainPost } from '../core/post.ts';

export const forms = new Hono();

const toast = (text: string): UiResponse => ({ showToast: text });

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
