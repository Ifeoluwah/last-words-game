import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createDailyPost } from '../core/post.ts';

export const menu = new Hono();

const toast = (text: string): UiResponse => ({ showToast: { text, appearance: 'neutral' } });

menu.post('/post-create', async (c) => {
  try {
    const r = await createDailyPost();
    if (!r.created) {
      return c.json<UiResponse>(
        r.postId && context.subredditName
          ? { ...toast("Today's post already exists."), navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${r.postId}` }
          : toast("Today's post is already being created."),
      );
    }
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${r.postId}` });
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(toast('Failed to create post'), 400);
  }
});

menu.post('/post-create-custom', async (c) =>
  c.json<UiResponse>({
    showForm: {
      name: 'createPost',
      form: {
        title: 'Create Viper Rush post',
        description: 'Makes a playable Viper Rush post. It does not check for an existing post.',
        acceptLabel: 'Create post',
        fields: [{ name: 'title', label: 'Title', type: 'string', required: true, helpText: 'Up to 300 characters.' }],
      },
    },
  }),
);
