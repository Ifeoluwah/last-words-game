import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statsLookPossible } from '../shared/mission.ts';
import { bonusPoints, isPlausibleRun, roundScore } from '../shared/snake/score.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { createWorld, populate } from '../shared/snake/world.ts';

test('bots rarely die on their own: far fewer deaths than the old 130 per round', () => {
  const w = createWorld(104729);
  populate(w, null);
  let deaths = 0;
  let bodyDeaths = 0;
  while (!w.round.over) {
    stepWorld(w);
    for (const e of drainEvents(w)) {
      if (e.kind !== 'death') continue;
      deaths++;
      if (e.cause === 'body') bodyDeaths++;
    }
  }
  assert.ok(deaths < 70, `bots died ${deaths} times in one round`);
  assert.ok(bodyDeaths < 60, `${bodyDeaths} bots ran into bodies`);
});

test('the server still accepts a legitimately huge round', () => {
  const stats = { peak: 600, kills: 40, snips: 45, survived: true, lives: 3, bounty: 5, revenge: 2, rival: 0, activeSeconds: 180 };
  assert.ok(statsLookPossible(stats));
  const raw = roundScore(stats.peak, stats.kills, stats.snips, 5) + bonusPoints(stats);
  assert.ok(isPlausibleRun(raw, stats.activeSeconds, 185));
});
