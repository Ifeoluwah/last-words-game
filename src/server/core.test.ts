import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from './core/memoryStore.ts';
import { LIMITS, allow } from './core/ratelimit.ts';
import { touchStreak } from './core/retention.ts';

test('rate limit allows the limit then blocks, per minute', async () => {
  const s = createMemoryStore();
  const t = 1_800_000_000_000;
  for (let i = 0; i < LIMITS.run; i++) assert.equal(await allow(s, 'u', 'run', t), true);
  assert.equal(await allow(s, 'u', 'run', t), false);
  assert.equal(await allow(s, 'u', 'run', t + 60_000), true);
  assert.equal(await allow(s, 'other', 'run', t), true);
});

test('the play streak counts consecutive days', async () => {
  const s = createMemoryStore();
  assert.equal(await touchStreak(s, 'u1', '2026-12-08'), 1);
  assert.equal(await touchStreak(s, 'u1', '2026-12-08'), 1);
  assert.equal(await touchStreak(s, 'u1', '2026-12-09'), 2);
  assert.equal(await touchStreak(s, 'u1', '2026-12-12'), 1);
});
