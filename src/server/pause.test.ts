import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggression } from '../shared/snake/bots.ts';
import { isPlausibleRun, maxScoreFor, MAX_PLAUSIBLE_SCORE } from '../shared/snake/score.ts';
import { stepWorld } from '../shared/snake/step.ts';
import { createWorld, getSnake, grantProtection, isProtected, populate } from '../shared/snake/world.ts';

test('resume protection lasts its time and does not reset the bot ramp', () => {
  const w = createWorld(7);
  populate(w, 'me');
  for (let i = 0; i < 60 * 40; i++) stepWorld(w, { boost: false, lunge: false });
  const me = getSnake(w, w.playerId);
  assert.ok(me);
  const before = aggression(w);
  assert.equal(isProtected(w, me), false);
  grantProtection(w, me, 1.5);
  assert.equal(isProtected(w, me), true);
  assert.equal(aggression(w), before, 'the ramp reads spawnedAt, which protection leaves alone');
  for (let i = 0; i < 60 * 1.4; i++) stepWorld(w, undefined);
  assert.equal(isProtected(w, me), true);
  for (let i = 0; i < 60 * 0.2; i++) stepWorld(w, undefined);
  assert.equal(isProtected(w, me), false);
});

test('score checks use active play time, so pausing cannot help and rushing cannot cheat', () => {
  assert.equal(isPlausibleRun(100, 120, 300), true, 'a long pause is fine');
  assert.equal(isPlausibleRun(100, 120, 60), false, 'cannot play more than wall time allows');
  assert.equal(isPlausibleRun(maxScoreFor(30) + 1, 30, 300), false, 'a 30 s run cannot post a 3 min score');
  assert.equal(isPlausibleRun(maxScoreFor(30), 30, 300), true);
  assert.equal(isPlausibleRun(MAX_PLAUSIBLE_SCORE, 180, 180), true);
  assert.equal(isPlausibleRun(10, 500, 9999), false, 'more than a round of active time');
  assert.equal(isPlausibleRun(Number.NaN, 10, 10), false);
  assert.equal(isPlausibleRun(-1, 10, 10), false);
});
