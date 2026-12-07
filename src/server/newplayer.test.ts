import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggression } from '../shared/snake/bots.ts';
import { newPlayerEase } from '../shared/snake/newPlayer.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import { addSnake, createWorld } from '../shared/snake/world.ts';
import type { World } from '../shared/snake/types.ts';
import { addCareer, getRoundsPlayed } from './core/career.ts';
import { buildDaily } from './core/daily.ts';
import { createMemoryStore } from './core/memoryStore.ts';

/** A world with just the human, spawned at t=0, with the clock set to `t` and the given ease. */
const at = (t: number, ease: number): World => {
  const w = createWorld(1);
  const p = addSnake(w, 'player', 'me', null);
  w.playerId = p.id;
  p.spawnedAt = 0;
  w.round.t = t;
  w.botEase = ease;
  return w;
};

test('the ease is full for the first rounds, steps down evenly, and is gone from round 11', () => {
  const { fullEaseRounds, normalFromRound } = TUNING.newPlayer;
  assert.equal(fullEaseRounds, 3);
  assert.equal(normalFromRound, 11);
  // roundsPlayed counts finished rounds, so the next round is roundsPlayed + 1.
  for (const played of [0, 1, 2]) assert.equal(newPlayerEase(played), 1, `round ${played + 1}`);
  assert.equal(newPlayerEase(3), 7 / 8, 'round 4');
  assert.equal(newPlayerEase(9), 1 / 8, 'round 10');
  for (const played of [10, 11, 50, 1000]) assert.equal(newPlayerEase(played), 0, `round ${played + 1}`);
  for (let played = 2; played < 10; played++) assert.ok(newPlayerEase(played + 1) < newPlayerEase(played), `falls from round ${played + 1} to ${played + 2}`);
  assert.equal(newPlayerEase(-5), 1, 'nonsense counts are treated as a brand-new player');
});

test('no ease: bot aggression toward the human is exactly as before', () => {
  const { graceSeconds, rampSeconds } = TUNING.bots;
  assert.equal(aggression(at(graceSeconds - 1, 0)), 0);
  assert.ok(Math.abs(aggression(at(graceSeconds + rampSeconds / 2, 0)) - 0.5) < 1e-9);
  assert.equal(aggression(at(graceSeconds + rampSeconds + 5, 0)), 1);
});

test('full ease: bots wait longer, build up more slowly and never go past the ceiling', () => {
  const { graceSeconds, rampSeconds } = TUNING.bots;
  const np = TUNING.newPlayer;
  const grace = graceSeconds + np.extraGraceSeconds;
  assert.equal(aggression(at(grace - 1, 1)), 0, 'still in the longer grace');
  assert.ok(aggression(at(graceSeconds + rampSeconds, 1)) === 0, 'when normal bots are already at full, these have not started');
  const ramp = rampSeconds * np.rampMul;
  assert.ok(Math.abs(aggression(at(grace + ramp / 2, 1)) - np.maxAggression / 2) < 1e-9, 'halfway up a slower ramp');
  assert.equal(aggression(at(grace + ramp + 100, 1)), np.maxAggression, 'capped for good');
  // Part ease sits in between.
  const half = aggression(at(200, 0.5));
  assert.ok(half > np.maxAggression && half < 1, `half ease tops out at ${half}`);
});

test('the server counts finished rounds and sends them with the daily data; a guest counts as new', async () => {
  const store = createMemoryStore();
  assert.equal(await getRoundsPlayed(store, 'u1'), 0);
  await addCareer(store, 'u1', { rounds: 1 });
  await addCareer(store, 'u1', { rounds: 1, kills: 2 });
  assert.equal(await getRoundsPlayed(store, 'u1'), 2);
  assert.equal(await getRoundsPlayed(store, undefined), 0);
  const daily = await buildDaily(store, { day: '2026-12-07', launchDay: '2026-12-01', userId: 'u1' });
  assert.equal(daily.roundsPlayed, 2);
});
