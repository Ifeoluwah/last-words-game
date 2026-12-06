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

// The bots used to die about 130 times a round on their own, and nearly all on someone's body. Every one of those was a kill
// for the body's owner, which is how a single round could end with 30 kills. These bounds are well above what the bots do now
// (about 40 at normal speed, about 50 on Turbo Day) and well below the old numbers.
test('bots rarely die on their own at normal speed', () => {
  const r = botOnlyRound(104729, 1);
  assert.ok(r.deaths < 70, `bots died ${r.deaths} times in one round`);
  assert.ok(r.body < 60, `${r.body} bots ran into bodies`);
});

test('bots allow for Turbo Day: faster, but no quicker to turn', () => {
  const r = botOnlyRound(104729, 1.3);
  assert.ok(r.deaths < 75, `bots died ${r.deaths} times in one Turbo Day round`);
});

test('Sudden Death is not a massacre: the wall stops well short of a tiny circle', () => {
  const r = botOnlyRound(31337, 1);
  assert.ok(r.last30 < 30, `${r.last30} bots died in the last 30 seconds`);
});

test('the server still accepts a legitimately huge round', () => {
  const stats = { peak: 600, kills: 40, snips: 45, survived: true, lives: 3, bounty: 5, revenge: 2, rival: 0, activeSeconds: 180 };
  assert.ok(statsLookPossible(stats));
  const raw = roundScore(stats.peak, stats.kills, stats.snips, 5) + bonusPoints(stats);
  assert.ok(isPlausibleRun(raw, stats.activeSeconds, 185));
});
