import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from './core/memoryStore.ts';
import { addGrave, getGrave, listGraves, removeGrave, topGrave, wipeDay } from './core/graves.ts';
import { castVote, myVotes, nextVote } from './core/votes.ts';
import { allow } from './core/ratelimit.ts';
import { blockReason, moderateText } from './core/moderation.ts';
import { K } from './core/keys.ts';
import { canSeed } from './core/seed.ts';
import { returnHook, touchStreak } from './core/retention.ts';
import type { StoredGrave } from '../shared/types.ts';

const DAY = '2026-12-08';
const mk = (id: string, userId: string, over: Partial<StoredGrave> = {}): StoredGrave => ({
  id,
  userId,
  username: `name-${userId}`,
  x: 10,
  y: 10,
  text: `text ${id}`,
  score: 0,
  createdAt: 1_800_000_000_000,
  cause: 'spike',
  ...over,
});

test('moderation blocks links, contacts, mentions and slurs; allows normal text', () => {
  assert.ok(blockReason('visit http://x.io'));
  assert.ok(blockReason('go to evil.com'));
  assert.ok(blockReason('mail me a@b.co'));
  assert.ok(blockReason('call 555 123 4567'));
  assert.ok(blockReason('ask u/someone'));
  assert.ok(blockReason('see r/foo'));
  assert.ok(blockReason('n1gg3r'));
  assert.ok(blockReason('k y s'));
  assert.equal(blockReason('jump EARLY'), null);
  assert.equal(blockReason("the spikes are fake"), null);
  assert.equal(blockReason('class assassin'), null);
});

test('moderateText cleans then validates', () => {
  assert.deepEqual(moderateText('  <i>hello</i>  '), { ok: true, text: 'hello' });
  assert.equal(moderateText('<br>').ok, false);
  const long = moderateText('x'.repeat(100));
  assert.ok(long.ok && long.text.length === 40);
});

test('a new grave replaces the old one and cleans its votes', async () => {
  const s = createMemoryStore();
  await addGrave(s, DAY, mk('a', 'u1'));
  await castVote(s, DAY, 'a', 'u2', 1);
  assert.equal((await s.hGetAll(K.votes('a'))).u2, '1');
  await addGrave(s, DAY, mk('b', 'u1', { createdAt: 1_800_000_100_000 }));
  assert.equal(await getGrave(s, DAY, 'a'), null);
  assert.deepEqual(await s.hGetAll(K.votes('a')), {});
  assert.equal(await s.zCard(K.graves(DAY)), 1);
  assert.equal(await s.hGet(K.userGrave(DAY), 'u1'), 'b');
});

test('per-day keys get an expiry', async () => {
  const s = createMemoryStore();
  await addGrave(s, DAY, mk('a', 'u1'));
  assert.ok((s.expiries.get(K.grave(DAY, 'a')) ?? 0) > 0);
  assert.ok((s.expiries.get(K.graves(DAY)) ?? 0) > 0);
});

test('voting: toggle, switch, clear, own-grave block, ranking update', async () => {
  const s = createMemoryStore();
  await addGrave(s, DAY, mk('a', 'u1'));
  const base = await s.zScore(K.graves(DAY), 'a');
  assert.deepEqual(await castVote(s, DAY, 'a', 'u2', 1), { ok: true, score: 1, myVote: 1 });
  assert.equal(await s.zScore(K.graves(DAY), 'a'), (base ?? 0) + 3600);
  assert.deepEqual(await castVote(s, DAY, 'a', 'u2', 1), { ok: true, score: 0, myVote: 0 });
  assert.deepEqual(await castVote(s, DAY, 'a', 'u2', -1), { ok: true, score: -1, myVote: -1 });
  assert.deepEqual(await castVote(s, DAY, 'a', 'u2', 1), { ok: true, score: 1, myVote: 1 });
  assert.deepEqual(await castVote(s, DAY, 'a', 'u2', 0), { ok: true, score: 0, myVote: 0 });
  assert.deepEqual(await castVote(s, DAY, 'a', 'u1', 1), { ok: false, reason: 'own' });
  assert.deepEqual(await castVote(s, DAY, 'zzz', 'u2', 1), { ok: false, reason: 'missing' });
  assert.equal(nextVote(-1, -1), 0);
  await castVote(s, DAY, 'a', 'u3', -1);
  assert.deepEqual(await myVotes(s, ['a'], 'u3'), { a: -1 });
});

test('graves at net -10 are hidden from the list', async () => {
  const s = createMemoryStore();
  await addGrave(s, DAY, mk('a', 'u1', { score: 0 }));
  await addGrave(s, DAY, mk('b', 'u2'));
  for (let i = 0; i < 10; i++) await castVote(s, DAY, 'a', `v${i}`, -1);
  const ids = (await listGraves(s, DAY)).map((g) => g.id);
  assert.deepEqual(ids, ['b']);
});

test('list is ordered by rank and capped', async () => {
  const s = createMemoryStore();
  for (let i = 0; i < 5; i++) await addGrave(s, DAY, mk(`g${i}`, `u${i}`, { createdAt: 1_800_000_000_000 + i * 1000 }));
  await castVote(s, DAY, 'g0', 'x', 1);
  assert.deepEqual((await listGraves(s, DAY, 3)).map((g) => g.id), ['g0', 'g4', 'g3']);
  assert.equal((await topGrave(s, DAY))?.id, 'g0');
});

test('mod removal and wipe', async () => {
  const s = createMemoryStore();
  await addGrave(s, DAY, mk('a', 'u1'));
  await addGrave(s, DAY, mk('b', 'u2'));
  assert.equal(await removeGrave(s, DAY, 'a'), true);
  assert.equal(await removeGrave(s, DAY, 'a'), false);
  assert.equal(await s.hGet(K.userGrave(DAY), 'u1'), undefined);
  assert.equal(await wipeDay(s, DAY), 1);
  assert.deepEqual(await listGraves(s, DAY), []);
});

test('rate limit allows the limit then blocks, per minute', async () => {
  const s = createMemoryStore();
  const t = 1_800_000_000_000;
  for (let i = 0; i < 10; i++) assert.equal(await allow(s, 'u', 'grave', t), true);
  assert.equal(await allow(s, 'u', 'grave', t), false);
  assert.equal(await allow(s, 'u', 'grave', t + 60_000), true);
  assert.equal(await allow(s, 'other', 'grave', t), true);
});

test('seed action is limited to the dev subreddit', () => {
  assert.equal(canSeed('LastWordsDev'), true);
  assert.equal(canSeed('lastwordsdev'), true);
  assert.equal(canSeed('r/LastWordsDev'), true);
  assert.equal(canSeed('gaming'), false);
  assert.equal(canSeed('LastWordsDev2'), false);
  assert.equal(canSeed(undefined), false);
});

test('return hook and streak', async () => {
  const s = createMemoryStore();
  await addGrave(s, '2026-12-08', mk('a', 'u1', { text: 'jump early', score: 4 }));
  await s.set(K.lastGrave('u1'), '2026-12-08:a');
  assert.deepEqual(await returnHook(s, 'u1', '2026-12-09'), { text: 'jump early', score: 4 });
  assert.equal(await returnHook(s, 'u1', '2026-12-10'), null);
  assert.equal(await touchStreak(s, 'u1', '2026-12-08'), 1);
  assert.equal(await touchStreak(s, 'u1', '2026-12-08'), 1);
  assert.equal(await touchStreak(s, 'u1', '2026-12-09'), 2);
  assert.equal(await touchStreak(s, 'u1', '2026-12-12'), 1);
});
