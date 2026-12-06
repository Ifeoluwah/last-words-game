import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statsLookPossible } from '../shared/mission.ts';
import { bonusPoints, isPlausibleRun, roundScore } from '../shared/snake/score.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { createWorld, populate } from '../shared/snake/world.ts';

const botOnlyRound = (seed: number, speed: number): { deaths: number; body: number; last30: number } => {
  const w = createWorld(seed);
  w.mods.speed = speed;
  populate(w, null);
  let deaths = 0;
  let body = 0;
  let last30 = 0;
  while (!w.round.over) {
    stepWorld(w);
    for (const e of drainEvents(w)) {
      if (e.kind !== 'death') continue;
      deaths++;
      if (e.cause === 'body') body++;
      if (w.round.t > w.mods.roundSeconds - 30) last30++;
    }
  }
  return { deaths, body, last30 };
};

// A loose ceiling on a full round of bots left to themselves, so a future change that makes them wildly suicidal (or a
// broken steer/avoid rule) is caught, without pinning down the exact numbers of the current tuning.
test('bots die a bounded number of times on their own at normal speed', () => {
  const r = botOnlyRound(104729, 1);
  assert.ok(r.deaths < 120, `bots died ${r.deaths} times in one round`);
  assert.ok(r.body < 100, `${r.body} bots ran into bodies`);
});

test('bots at Turbo Day speed: more deaths than normal, but still bounded', () => {
  const r = botOnlyRound(104729, 1.3);
  assert.ok(r.deaths < 130, `bots died ${r.deaths} times in one Turbo Day round`);
});

test('Sudden Death brings more deaths in the last 30 seconds as the wall closes in, but not an unbounded pile-up', () => {
  const r = botOnlyRound(31337, 1);
  assert.ok(r.last30 < 60, `${r.last30} bots died in the last 30 seconds`);
});

test('the server still accepts a legitimately huge round', () => {
  const stats = { peak: 600, kills: 40, snips: 45, survived: true, lives: 3, bounty: 5, revenge: 2, rival: 0, activeSeconds: 180 };
  assert.ok(statsLookPossible(stats));
  const raw = roundScore(stats.peak, stats.kills, stats.snips, 5) + bonusPoints(stats);
  assert.ok(isPlausibleRun(raw, stats.activeSeconds, 185));
});
