import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feedLine } from '../shared/snake/feed.ts';
import { addSnake, createWorld } from '../shared/snake/world.ts';

const pick = (l: ReturnType<typeof feedLine>) => (l ? { text: l.text, major: l.major, you: l.you } : null);

test('the kill feed names who did what, ghosts by username, and keeps bot-only noise quiet', () => {
  const w = createWorld(1);
  const me = addSnake(w, 'player', 'u/alice', null, 1);
  const ghost = addSnake(w, 'ghost', 'u/Alex', null, 1);
  const bot = addSnake(w, 'bot', 'Wisp', null, 0.5);
  const bot2 = addSnake(w, 'bot', 'Moth', null, 0.5);
  const death = (snakeId: number, killerId: number | null, cause: 'body' | 'head' | 'wall' = 'body') =>
    feedLine(w, { kind: 'death', snakeId, killerId, cause, x: 0, y: 0, mass: 10 });
  assert.deepEqual(pick(death(me.id, bot.id)), { text: 'Wisp ate u/alice', major: true, you: false });
  assert.deepEqual(pick(death(bot.id, ghost.id)), { text: 'u/Alex ate Wisp', major: true, you: null });
  assert.equal(death(bot2.id, bot.id)?.major, false);
  assert.equal(death(bot.id, null, 'wall'), null, 'a bot hitting the wall is not news');
  assert.equal(death(ghost.id, null, 'wall')?.text, 'u/Alex hit the wall');
  const snip = feedLine(w, { kind: 'snip', snakeId: ghost.id, victimId: me.id, x: 0, y: 0, amount: 3 });
  assert.deepEqual(pick(snip), { text: "u/Alex snipped u/alice's tail!", major: true, you: false });
  assert.equal(feedLine(w, { kind: 'lunge', snakeId: me.id }), null);
});
