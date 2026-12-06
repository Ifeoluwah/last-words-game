import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modifierFor } from '../shared/daily.ts';
import type { RoundStats } from '../shared/mission.ts';
import { roundScore } from '../shared/snake/score.ts';
import { getBoard, startRound, submitRound } from './core/board.ts';
import { K } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import type { Store } from './core/storeTypes.ts';

const DAY = '2026-12-08';
const T0 = 1_000_000;
const ALICE = { userId: 't2_alice', username: 'alice' };
const stats = (peak: number): RoundStats => ({ peak, kills: 3, snips: 2, survived: false, lives: 3, bounty: 0, revenge: 0, rival: 0, activeSeconds: 100 });
const scoreOf = (peak: number): number => roundScore(peak, 3, 2, modifierFor(DAY).snipPoints);

const play = async (store: Store, peak: number) => {
  await startRound(store, ALICE.userId, T0);
  const r = await submitRound(store, DAY, ALICE, { mode: 'solo', stats: stats(peak) }, T0 + 150_000);
  assert.ok(r.ok);
  return r.value;
};
const best = async (store: Store): Promise<number | undefined> => (await getBoard(store, DAY, ALICE.userId)).me?.best;

test('a higher score replaces the stored best; a lower one does not', async () => {
  const store = createMemoryStore();
  const low = scoreOf(800);
  const high = scoreOf(806);
  assert.equal((await play(store, 800)).score, low);
  assert.equal(await best(store), low);
  assert.equal((await play(store, 806)).score, high);
  assert.equal(await best(store), high, 'the better round must replace the old best');
  assert.equal((await getBoard(store, DAY, ALICE.userId)).top[0]?.score, high);
  assert.equal(await store.hGet(K.best(DAY), ALICE.userId), `${high}|3|2`);
  await play(store, 790);
  assert.equal(await best(store), high, 'a worse round never lowers it');
  assert.equal((await getBoard(store, DAY, ALICE.userId)).players, 1, 'still one entry for this player');
});

test('the best still updates when WATCH transactions are cancelled by other players\' writes', async () => {
  const mem = createMemoryStore();
  // A store whose transactions are all aborted, as Devvit does (silently) when a watched key changes under you.
  const aborting: Store = { ...mem, atomic: async () => undefined };
  await play(aborting, 800);
  await play(aborting, 806);
  assert.equal(await best(aborting), scoreOf(806));
});

test('a score write that goes missing is noticed and repeated', async () => {
  const mem = createMemoryStore();
  let dropped = 0;
  const flaky: Store = {
    ...mem,
    zAdd: async (key, member, score) => {
      if (key === K.board(DAY) && dropped < 1) {
        dropped++;
        return;
      }
      await mem.zAdd(key, member, score);
    },
  };
  await play(flaky, 806);
  assert.equal(dropped, 1);
  assert.equal(await best(flaky), scoreOf(806));
});
