import { Hono } from 'hono';
import type { MenuItemRequest, UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createDailyPost } from '../core/post.ts';
import { getPostDay } from '../core/days.ts';
import { getLaunchDay, levelForDay } from '../core/days.ts';
import { canSeed, seedGraves } from '../core/seed.ts';
import { wipeDay } from '../core/graves.ts';
import { devvitStore as store } from '../core/store.ts';

export const menu = new Hono();

const toast = (text: string, appearance: 'success' | 'neutral' = 'neutral'): UiResponse => ({
  showToast: { text, appearance },
});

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
menu.post('/remove-grave', async (c) =>
  c.json<UiResponse>({
    showForm: {
      name: 'removeGrave',
      form: {
        title: 'Remove a grave',
        description: 'Enter the grave id shown on its card (tiny # code).',
        acceptLabel: 'Remove',
        fields: [{ name: 'graveId', label: 'Grave id', type: 'string', required: true }],
      },
    },
  }),
);

menu.post('/wipe-day', async (c) =>
  c.json<UiResponse>({
    showForm: {
      name: 'wipeDay',
      form: {
        title: "Wipe this post's graveyard",
        description: 'Deletes every grave for this post\'s day. Cannot be undone.',
        acceptLabel: 'Wipe',
        fields: [{ name: 'confirm', label: 'Yes, wipe all graves', type: 'boolean' }],
      },
    },
  }),
);

menu.post('/seed-graves', async (c) => {
  if (!canSeed(context.subredditName)) {
    return c.json<UiResponse>(toast('Seeding test graves only works on r/ViperRush.'));
  }
  const { targetId } = await c.req.json<MenuItemRequest>();
  const day = await getPostDay(store, context.postId ?? targetId);
  const level = levelForDay(day, await getLaunchDay(store));
  const n = await seedGraves(store, day, level, 220);
  return c.json<UiResponse>(toast(`Seeded ${n} test graves for ${day}.`, 'success'));
});

export const wipePostDay = async (): Promise<number> =>
  wipeDay(store, await getPostDay(store, context.postId));
