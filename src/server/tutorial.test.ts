import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_SPEED, DT } from '../shared/snake/constants.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { STEP_PATIENCE, beginStep, createTutorialWorld, guidePoint, stepDone } from '../shared/snake/tutorial.ts';
import type { StepState } from '../shared/snake/tutorial.ts';
import type { PlayerInput, World } from '../shared/snake/types.ts';
import { getSnake } from '../shared/snake/world.ts';

type Pilot = (w: World, st: StepState) => PlayerInput;
/** Run a step with a scripted player until it is done (or `limit` seconds pass). Returns the world, the state and whether it finished early. */
const run = (step: StepState['step'], pilot: Pilot, limit = 14): { w: World; st: StepState; done: boolean; seconds: number } => {
  const w = createTutorialWorld(7);
  const st = beginStep(w, step);
  for (let i = 0; i < limit * 60; i++) {
    stepWorld(w, pilot(w, st));
    if (stepDone(w, st, drainEvents(w), DT) && st.t < STEP_PATIENCE) return { w, st, done: true, seconds: st.t };
  }
  return { w, st, done: false, seconds: st.t };
};
const aimAt = (w: World, x: number, y: number): number => {
  const me = getSnake(w, w.playerId);
  return Math.atan2(y - (me?.y ?? 0), x - (me?.x ?? 0));
};

test('the tutorial world holds just you: no bots, no ambient orbs, and you cannot die', () => {
  const w = createTutorialWorld(1);
  assert.equal(w.snakes.length, 1);
  assert.equal(w.orbs.length, 0);
  assert.equal(w.forgiving, true);
});

test('steer: a pilot that chases the nearest orb finishes the lesson, alive', () => {
  const r = run('steer', (w, st) => {
    const g = guidePoint(w, st);
    return { aim: g ? aimAt(w, g.x, g.y) : -Math.PI / 2, boost: false, lunge: false };
  });
  assert.ok(r.done, 'finished');
  assert.ok(r.st.eaten >= 4);
  assert.equal(getSnake(r.w, r.w.playerId)?.alive, true);
});

test('boost: you only get across the dummy\'s path in front of it by boosting', () => {
  const heading = -Math.PI / 2;
  const straight = (boost: boolean): Pilot => () => ({ aim: heading, boost, lunge: false });
  // Boosting: done, and at the crossing your head is ahead of the dummy's head.
  const fast = run('boost', straight(true));
  assert.ok(fast.done, 'boosting finishes the step');
  const me = getSnake(fast.w, fast.w.playerId);
  const dummy = getSnake(fast.w, fast.st.dummyId);
  assert.ok(me && dummy);
  // The dummy moves to the right of the player (heading + 90deg = east): its head must not yet be past the player's line.
  assert.ok(dummy.x < me.x + 4, 'the dummy had not crossed yet when the player got there');
  // Walking: you never boost, so the step does not complete before the patience runs out.
  const slow = run('boost', straight(false), 10);
  assert.equal(slow.done, false);
});

test('bite: steering into the glowing tail snips it', () => {
  const r = run('bite', (w, st) => {
    const g = guidePoint(w, st);
    return { aim: g ? aimAt(w, g.x, g.y) : 0, boost: true, lunge: false };
  }, 17);
  assert.ok(r.done, `snipped within the patience (${r.seconds.toFixed(1)} s)`);
  assert.equal(r.st.snipped, true);
  assert.equal(getSnake(r.w, r.w.playerId)?.alive, true);
});

test('lunge: a lunge near the dummy finishes the lesson', () => {
  const r = run('lunge', (w, st) => {
    const g = guidePoint(w, st);
    const me = getSnake(w, w.playerId);
    const near = g && me ? Math.hypot(g.x - me.x, g.y - me.y) < 120 : false;
    return { aim: g ? aimAt(w, g.x, g.y) : 0, boost: false, lunge: near };
  });
  assert.ok(r.done, 'finished');
  assert.ok(r.st.lungeNear || r.st.dummyDown);
});

test('you cannot die in the tutorial: not at the wall, not in a dummy\'s body', () => {
  const w = createTutorialWorld(3);
  // Head for the wall at full boost for ten seconds.
  for (let i = 0; i < 600; i++) stepWorld(w, { aim: 0, boost: true, lunge: false });
  const me = getSnake(w, w.playerId);
  assert.equal(me?.alive, true);
  assert.ok(Math.hypot(me?.x ?? 0, me?.y ?? 0) < w.round.wallR);
  // Drive straight through the middle of the boost dummy.
  const w2 = createTutorialWorld(3);
  beginStep(w2, 'boost');
  for (let i = 0; i < 900; i++) stepWorld(w2, { aim: -Math.PI / 2, boost: false, lunge: false });
  assert.equal(getSnake(w2, w2.playerId)?.alive, true);
  // The same wall run in a normal world is fatal, so the forgiving flag is what saves you.
  const w3 = createTutorialWorld(3);
  w3.forgiving = false;
  let died = false;
  for (let i = 0; i < 600; i++) {
    stepWorld(w3, { aim: 0, boost: true, lunge: false });
    if (drainEvents(w3).some((e) => e.kind === 'death' && e.snakeId === w3.playerId)) died = true;
  }
  assert.equal(died, true);
});

test('dummies follow their plan: a line keeps its speed, a circle stays near where it began', () => {
  const w = createTutorialWorld(5);
  const st = beginStep(w, 'boost');
  const d = getSnake(w, st.dummyId);
  assert.ok(d);
  const x0 = d.x;
  const y0 = d.y;
  for (let i = 0; i < 120; i++) stepWorld(w, { aim: -Math.PI / 2, boost: false, lunge: false });
  const moved = Math.hypot(d.x - x0, d.y - y0);
  assert.ok(Math.abs(moved - BASE_SPEED * 0.45 * 2) < 6, `moved ${moved.toFixed(1)}`);
  const w2 = createTutorialWorld(5);
  const st2 = beginStep(w2, 'bite');
  const c = getSnake(w2, st2.dummyId);
  assert.ok(c);
  const cx = c.x;
  const cy = c.y;
  for (let i = 0; i < 600; i++) stepWorld(w2, { aim: -Math.PI / 2, boost: false, lunge: false });
  assert.ok(Math.hypot(c.x - cx, c.y - cy) < 220, 'still circling near its start');
});

import { createMemoryStore } from './core/memoryStore.ts';
import { addCareer } from './core/career.ts';
import { K } from './core/keys.ts';
import { isTutorialDone, markTutorialDone } from './core/tutorial.ts';

test('the tutorial flag: off for a new player, on once marked, and on for anyone who has already played a round', async () => {
  const store = createMemoryStore();
  assert.equal(await isTutorialDone(store, 't2_new'), false);
  assert.equal(await isTutorialDone(store, undefined), false, 'logged out: never done (the browser flag decides)');
  assert.equal(await markTutorialDone(store, 't2_new'), true);
  assert.equal(await isTutorialDone(store, 't2_new'), true);
  assert.equal(store.expiries.get(K.tutorial('t2_new')) !== undefined, true, 'the flag expires with the other per-user data');
  await addCareer(store, 't2_old', { rounds: 1 });
  assert.equal(await isTutorialDone(store, 't2_old'), true, 'a player from before the tutorial is done');
  assert.equal(await markTutorialDone(store, undefined), false);
});
