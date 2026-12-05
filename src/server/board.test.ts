import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBoard, startRound, submitRound } from './core/board.ts';
import { K, TTL_SECONDS } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import type { RoundStats } from '../shared/mission.ts';
import { encodePath } from '../shared/snake/replay.ts';
import { pickRuns, RUNS_KEPT, yesterdaysChampion } from './core/runs.ts';
import { addDays } from '../shared/day.ts';

const DAY = '2026-12-08';
const stats = (o: Partial<RoundStats> = {}): RoundStats => ({ peak: 50, kills: 2, snips: 1, survived: false, lives: 3, bounty: 0, revenge: 0, rival: 0, activeSeconds: 100, ...o });
const who = (n: string) => ({ userId: `t2_${n}`, username: n });

/** Play a round that took `wall` real seconds. */
const play = async (store: ReturnType<typeof createMemoryStore>, name: string, s: RoundStats, wall = 150) => {
  const t0 = 1_000_000;
  await startRound(store, who(name).userId, t0);
  return submitRound(store, DAY, who(name), { mode: 'solo', stats: s }, t0 + wall * 1000);
};

test('a round is scored on the server and your best of the day is kept', async () => {
  const store = createMemoryStore();
  const first = await play(store, 'ann', stats({ peak: 50, kills: 2, snips: 1 }));
  assert.ok(first.ok && first.value.accepted);
  const score = first.ok ? first.value.score : 0;
  const worse = await play(store, 'ann', stats({ peak: 20, kills: 0, snips: 0 }));
  assert.ok(worse.ok && worse.value.accepted);
  assert.equal(await store.zScore(K.board(DAY), 't2_ann'), score, 'a lower score does not replace the best');
  const better = await play(store, 'ann', stats({ peak: 90, kills: 5, snips: 2 }));
  assert.ok(better.ok && better.value.score > score);
  assert.equal(await store.zScore(K.board(DAY), 't2_ann'), better.ok ? better.value.score : -1);
});

test('the board shows the top 10 and your rank when you are further down', async () => {
  const store = createMemoryStore();
  for (let i = 0; i < 12; i++) await play(store, `p${i}`, stats({ peak: 20 + i * 5, kills: 0, snips: 0 }));
  const board = await getBoard(store, DAY, 't2_p0');
  assert.equal(board.top.length, 10);
  assert.equal(board.top[0]?.username, 'p11');
  assert.equal(board.players, 12);
  assert.deepEqual(board.me, { rank: 12, best: 20, kills: 0 });
  assert.equal(board.top.some((e) => e.mine), false);
  const top = await getBoard(store, DAY, 't2_p11');
  assert.equal(top.me?.rank, 1);
  assert.equal(top.top[0]?.mine, true);
});

test('cheats are refused: no round started, too little real time, impossible stats, anonymous', async () => {
  const store = createMemoryStore();
  const noStart = await submitRound(store, DAY, who('a'), { mode: 'solo', stats: stats() }, 5_000_000);
  assert.ok(noStart.ok && !noStart.value.accepted);
  const rushed = await play(store, 'b', stats({ activeSeconds: 150 }), 60);
  assert.ok(rushed.ok && !rushed.value.accepted, '150 s of play in 60 s of real time');
  const paused = await play(store, 'c', stats({ activeSeconds: 60 }), 600);
  assert.ok(paused.ok && paused.value.accepted, 'a long pause is fine');
  const huge = await play(store, 'd', stats({ peak: 99999 }));
  assert.equal(huge.ok, false);
  const anon = await submitRound(store, DAY, { userId: undefined, username: 'x' }, { mode: 'solo', stats: stats() });
  assert.ok(anon.ok && !anon.value.accepted);
  assert.equal(await store.zCard(K.board(DAY)), 1, 'only the honest round was kept');
  const again = await submitRound(store, DAY, who('c'), { mode: 'solo', stats: stats({ activeSeconds: 60 }) }, 2_000_000);
  assert.ok(again.ok && !again.value.accepted, 'one start allows one submit');
});

test('every per-day key expires after about 14 days', async () => {
  const store = createMemoryStore();
  await play(store, 'e', stats());
  assert.equal(store.expiries.get(K.board(DAY)), TTL_SECONDS);
  assert.equal(store.expiries.get(K.names(DAY)), TTL_SECONDS);
});

/** A believable 60 s path: a circle at 80 units a second. */
const circle = (seconds: number): string => {
  const flat: number[] = [];
  for (let i = 0; i <= seconds * 10; i++) flat.push(300 * Math.cos(i / 40), 300 * Math.sin(i / 40), 250);
  return encodePath(flat);
};

test('the top 20 runs of the day are kept; bad paths are not; you never get your own ghost', async () => {
  const store = createMemoryStore();
  const t0 = 1_000_000;
  for (let i = 0; i < 24; i++) {
    const s = stats({ peak: 20 + i, kills: 0, snips: 0, activeSeconds: 60 });
    await startRound(store, `t2_r${i}`, t0);
    await submitRound(store, DAY, { userId: `t2_r${i}`, username: `r${i}` }, { mode: 'solo', stats: s, path: circle(60) }, t0 + 70_000);
  }
  assert.equal(await store.zCard(K.runs(DAY)), RUNS_KEPT);
  assert.equal(await store.zScore(K.runs(DAY), 't2_r0'), undefined, 'the lowest were pushed out');
  assert.equal(store.expiries.get(K.runs(DAY)), TTL_SECONDS);
  const picked = await pickRuns(store, DAY, 't2_r23', 8);
  assert.equal(picked.length, 8);
  assert.equal(picked.some((r) => r.id === 't2_r23'), false);
  // A path that does not match the round is dropped, but the score still counts.
  await startRound(store, 't2_z', t0);
  const r = await submitRound(store, DAY, { userId: 't2_z', username: 'z' }, { mode: 'solo', stats: stats({ peak: 500, kills: 0, snips: 0, activeSeconds: 60 }), path: circle(5) }, t0 + 70_000);
  assert.ok(r.ok && r.value.accepted);
  assert.equal(await store.zScore(K.runs(DAY), 't2_z'), undefined);
});
test("yesterday's #1 is the champion, with their run if one was kept", async () => {
  const store = createMemoryStore();
  assert.equal(await yesterdaysChampion(store, DAY), null, 'nobody played yesterday');
  const yesterday = addDays(DAY, -1);
  const t0 = 1_000_000;
  for (const [name, peak] of [['low', 30], ['champ', 120], ['mid', 60]] as const) {
    await startRound(store, `t2_${name}`, t0);
    await submitRound(store, yesterday, { userId: `t2_${name}`, username: name }, { mode: 'solo', stats: stats({ peak, kills: 0, snips: 0, activeSeconds: 60 }), path: circle(60) }, t0 + 70_000);
  }
  const champ = await yesterdaysChampion(store, DAY);
  assert.equal(champ?.username, 'champ');
  assert.equal(champ?.userId, 't2_champ');
  assert.ok(champ?.run && champ.run.username === 'champ');
  assert.equal(await yesterdaysChampion(store, yesterday), null, 'the day before had no players');
});