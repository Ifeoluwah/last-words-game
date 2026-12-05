import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/levels/index.ts';
import {
  SAMPLE_EVERY_TICKS,
  compareRuns,
  decodePath,
  encodePath,
  pathAt,
  pathProblem,
  reachesGoal,
  runScore,
} from '../shared/run.ts';
import type { Sample } from '../shared/run.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import { listGhosts, submitRun } from './core/ghosts.ts';
import { K } from './core/keys.ts';

const level = LEVELS[0];
if (!level) throw new Error('no level');
const DAY = '2026-12-08';

/** A straight climb from the spawn: `n` samples, rising `rise` px per sample. */
const climb = (n: number, rise = 20): Sample[] =>
  Array.from({ length: n }, (_, i) => [level.spawn.x, level.spawn.y - i * rise] as const);

const body = (path: readonly Sample[], over: Record<string, unknown> = {}) => ({
  mode: 'solo',
  ticks: (path.length - 1) * SAMPLE_EVERY_TICKS,
  finished: false,
  path: encodePath(path),
  ...over,
});

const actor = (n: number) => ({ userId: `u${n}`, username: `racer${n}` });

test('paths survive an encode/decode round trip', () => {
  const p = climb(50);
  assert.deepEqual(decodePath(encodePath(p)), p);
  assert.equal(decodePath('not base64!!'), null);
  assert.equal(decodePath(''), null);
  assert.equal(decodePath(btoa('abc')), null);
});

test('pathAt interpolates and reports the end', () => {
  const p: Sample[] = [[0, 100], [60, 100], [60, 40]];
  const mid = pathAt(p, SAMPLE_EVERY_TICKS / 2);
  assert.equal(mid.x, 30);
  assert.equal(mid.ended, false);
  assert.equal(pathAt(p, 9999).ended, true);
  assert.deepEqual([pathAt(p, 9999).x, pathAt(p, 9999).y], [60, 40]);
});

test('run ranking: finished beats unfinished, faster beats slower, higher beats lower', () => {
  const fast = { finished: true, ticks: 3000, height: 290 };
  const slow = { finished: true, ticks: 4000, height: 290 };
  const high = { finished: false, ticks: 2000, height: 200 };
  const low = { finished: false, ticks: 2500, height: 100 };
  assert.ok(compareRuns(fast, slow) > 0 && compareRuns(slow, high) > 0 && compareRuns(high, low) > 0);
  assert.ok(runScore(fast) > runScore(slow) && runScore(slow) > runScore(high) && runScore(high) > runScore(low));
});

test('pathProblem rejects teleports, wrong starts and bad lengths', () => {
  const ok = climb(10);
  assert.equal(pathProblem(level, ok, 54), null);
  assert.ok(pathProblem(level, [...ok.slice(0, 3), [level.spawn.x, level.spawn.y - 900]], 18));
  assert.ok(pathProblem(level, ok.map(([x, y]) => [x + 200, y] as const), 54));
  assert.ok(pathProblem(level, ok, 600), 'ticks must match the sample count');
  assert.ok(pathProblem(level, [ok[0] ?? [0, 0]], 0), 'one sample is too short');
});

test('a solo run is stored, ranked and listed', async () => {
  const s = createMemoryStore();
  const r = await submitRun(s, DAY, level, actor(1), body(climb(30)));
  assert.ok(r.ok);
  assert.deepEqual(r.ok && { stored: r.value.stored, rank: r.value.rank }, { stored: true, rank: 1 });
  const ghosts = await listGhosts(s, DAY, 'u1');
  assert.equal(ghosts.length, 1);
  assert.equal(ghosts[0]?.username, 'racer1');
  assert.equal(ghosts[0]?.mine, true);
  assert.equal((await listGhosts(s, DAY, 'u2'))[0]?.mine, false);
});

test('only a better run replaces the player\'s own ghost', async () => {
  const s = createMemoryStore();
  await submitRun(s, DAY, level, actor(1), body(climb(30)));
  const worse = await submitRun(s, DAY, level, actor(1), body(climb(20)));
  assert.equal(worse.ok && worse.value.stored, false);
  assert.equal((await listGhosts(s, DAY, 'u1'))[0]?.height, Math.round((29 * 20) / 10));
  const better = await submitRun(s, DAY, level, actor(1), body(climb(40)));
  assert.equal(better.ok && better.value.stored, true);
  const ghosts = await listGhosts(s, DAY, 'u1');
  assert.equal(ghosts.length, 1);
  assert.equal(ghosts[0]?.height, Math.round((39 * 20) / 10));
});

test('race runs are validated but never stored', async () => {
  const s = createMemoryStore();
  const r = await submitRun(s, DAY, level, actor(1), body(climb(30), { mode: 'race' }));
  assert.equal(r.ok && r.value.stored, false);
  assert.equal((await listGhosts(s, DAY, 'u1')).length, 0);
  const bad = await submitRun(s, DAY, level, actor(1), body(climb(30), { mode: 'race', ticks: 5 }));
  assert.equal(bad.ok, false);
});

test('the board keeps the best 10; the race lists at most 9', async () => {
  const s = createMemoryStore();
  for (let i = 1; i <= 12; i++) await submitRun(s, DAY, level, actor(i), body(climb(10 + i * 3)));
  assert.equal(await s.zCard(K.ghosts(DAY)), 10);
  const ghosts = await listGhosts(s, DAY, 'u1');
  assert.equal(ghosts.length, 9);
  assert.ok(ghosts.every((g, i) => i === 0 || (ghosts[i - 1]?.height ?? 0) >= g.height), 'best first');
  assert.ok(!ghosts.some((g) => g.username === 'racer1'), 'the weakest runs were evicted');
});

test('trivial runs and logged-out runs are not stored; a fake finish is not believed', async () => {
  const s = createMemoryStore();
  assert.equal((await submitRun(s, DAY, level, actor(1), body(climb(3, 5)))).ok && true, true);
  assert.equal(await s.zCard(K.ghosts(DAY)), 0);
  await submitRun(s, DAY, level, { userId: undefined, username: 'anon' }, body(climb(30)));
  assert.equal(await s.zCard(K.ghosts(DAY)), 0);
  const claimed = await submitRun(s, DAY, level, actor(2), body(climb(30), { finished: true }));
  assert.ok(claimed.ok);
  assert.equal((await listGhosts(s, DAY, 'u2'))[0]?.finished, false);
  assert.equal(reachesGoal(level, climb(30)), false);
});

import { formatTime, ordinal, shareText, standing } from '../shared/race.ts';

const res = (height: number, ticks = 3000, finished = false) => ({ finished, ticks, height });
const rival = (name: string, r: ReturnType<typeof res>, mine = false) => ({ username: name, result: r, mine });

test('race standing: place, beaten count and ordering', () => {
  const rivals = [rival('a', res(300, 4000, true)), rival('b', res(150)), rival('c', res(50)), rival('d', res(150, 2000))];
  const st = standing(res(120), rivals);
  assert.equal(st.total, 5);
  assert.equal(st.place, 4);
  assert.equal(st.beat, 1);
  assert.deepEqual(st.rows.map((r) => r.name), ['a', 'b', 'd', 'You', 'c']);
  const winner = standing(res(300, 2500, true), rivals);
  assert.equal(winner.place, 1);
  assert.equal(winner.beat, 4);
});

test('ordinals, times and the share line', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 103].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '103rd']);
  assert.equal(formatTime(60 * 72), '1:12');
  const rivals = [rival('a', res(300)), rival('b', res(10)), rival('me', res(5), true)];
  const me = res(100, 60 * 65);
  const text = shareText(3, me, standing(me, rivals));
  assert.ok(text.includes('Day 3') && text.includes('2nd of 4') && text.includes('beat 2/3'));
  assert.ok(text.includes('\u{1F7E5}\u{1F7E9}\u{1F7E9}'));
  assert.ok(shareText(1, res(0), standing(res(0), [])).includes('No ghosts yet'));
});
