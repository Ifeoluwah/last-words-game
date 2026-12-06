import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_R, DT, SPAWN_ZONE, START_MASS, lengthFor } from '../shared/snake/constants.ts';
import { killSnake } from '../shared/snake/combat.ts';
import { CUE, cuesFor } from '../shared/snake/cues.ts';
import { angleDiff } from '../shared/snake/geom.ts';
import { stepWorld, drainEvents } from '../shared/snake/step.ts';
import { ARROW_AFTER, STEP_CUES, STEP_PATIENCE, TUTORIAL_STEPS, beginStep, createTutorialWorld, stepDone } from '../shared/snake/tutorial.ts';
import { Trail } from '../shared/snake/trail.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { WALL_WARN_DISTANCE, wallWarning } from '../shared/snake/wallWarn.ts';
import { addSnake, createWorld, getSnake, populate, refreshBody, respawn } from '../shared/snake/world.ts';

const empty = (): World => {
  const w = createWorld(9);
  w.mods.ambientOrbs = 0;
  return w;
};
const put = (w: World, x: number, y: number, angle: number, mass = START_MASS, kind: Snake['kind'] = 'ghost'): Snake => {
  const s = addSnake(w, kind, `s${w.snakes.length}`, null, 1);
  s.x = x;
  s.y = y;
  s.angle = angle;
  s.aim = angle;
  s.mass = mass;
  s.peak = mass;
  s.trail = new Trail(x, y, angle, lengthFor(mass));
  s.spawnedAt = -100;
  s.snipImmuneUntil = 0;
  refreshBody(s);
  return s;
};

test('spawns and respawns land well inside the arena, facing the middle, also while the wall closes in', () => {
  for (const wallR of [ARENA_R, 800, 600, ARENA_R * 0.55]) {
    const w = createWorld(3);
    w.mods.ambientOrbs = 0;
    w.round.wallR = wallR;
    populate(w, 'me');
    const me = getSnake(w, w.playerId);
    assert.ok(me);
    for (let i = 0; i < 80; i++) {
      respawn(w, me, i % 2 === 0);
      const d = Math.hypot(me.x, me.y);
      assert.ok(d <= wallR * SPAWN_ZONE + 0.01, `spawn at ${d.toFixed(0)} with the wall at ${wallR.toFixed(0)}`);
      assert.ok(Math.abs(angleDiff(me.angle, Math.atan2(-me.y, -me.x))) <= 0.26, 'faces the middle');
    }
  }
});

test('a successful reclaim never brings you back at the wall', () => {
  const w = empty();
  const me = put(w, 0, 0, 0, 60, 'player');
  w.playerId = me.id;
  killSnake(w, me, null, 'wall');
  const g = w.ghost;
  assert.ok(g);
  // The ghost has wandered out to the wall and has what it needs.
  g.x = w.round.wallR - 20;
  g.y = 0;
  g.got = g.need;
  stepWorld(w, { aim: 0, boost: false, lunge: false });
  const events = drainEvents(w);
  assert.ok(events.some((e) => e.kind === 'revive'));
  assert.ok(me.alive);
  assert.ok(Math.hypot(me.x, me.y) <= w.round.wallR * SPAWN_ZONE + 0.01, `back at ${Math.hypot(me.x, me.y).toFixed(0)}`);
  assert.ok(Math.abs(angleDiff(me.angle, Math.atan2(-me.y, -me.x))) < 0.01, 'facing the middle');
});

test('the death beat: the ghost and its timer wait while the hold is on, then the full time is there', () => {
  const w = empty();
  const me = put(w, 0, 0, 0, 40, 'player');
  w.playerId = me.id;
  killSnake(w, me, null, 'body');
  const g = w.ghost;
  assert.ok(g);
  assert.equal(g.hold, false, 'a new ghost is not held until the scene asks');
  // Keep its own orbs out of reach, so the attempt neither succeeds nor fails early.
  for (const o of w.orbs) o.x += 700;
  g.hold = true;
  const x0 = g.x;
  const t0 = g.left;
  for (let i = 0; i < 90; i++) stepWorld(w, { aim: 0, boost: false, lunge: false });
  assert.equal(g.left, t0, 'the clock has not started');
  assert.equal(g.x, x0, 'the ghost has not moved');
  g.hold = false;
  for (let i = 0; i < 60; i++) stepWorld(w, { aim: 0, boost: false, lunge: false });
  assert.ok(Math.abs(t0 - g.left - 1) < 0.05, `one second of the timer went by (${(t0 - g.left).toFixed(2)})`);
  assert.equal(t0, TUNING.reclaim.seconds, 'the full reclaim time is intact');
});

test('wall warning: silent far away, stronger the closer you get, pointing out toward the wall', () => {
  const w = empty();
  const me = put(w, 0, 0, 0, START_MASS, 'player');
  assert.equal(wallWarning(w, me), null);
  me.x = w.round.wallR - me.r - WALL_WARN_DISTANCE - 5;
  assert.equal(wallWarning(w, me), null, 'just outside the warning distance');
  me.x = w.round.wallR - me.r - WALL_WARN_DISTANCE / 2;
  const mid = wallWarning(w, me);
  assert.ok(mid && Math.abs(mid.strength - 0.5) < 0.01 && mid.ux === 1 && mid.uy === 0);
  me.x = w.round.wallR - me.r - 10;
  const near = wallWarning(w, me);
  assert.ok(near && mid && near.strength > mid.strength);
  me.x = 0;
  me.y = -(w.round.wallR - me.r - 20);
  const top = wallWarning(w, me);
  assert.ok(top && top.uy === -1, 'the wall is at the top of the screen');
  w.round.wallR = 400;
  me.x = 0;
  me.y = 380;
  assert.ok(wallWarning(w, me), 'it follows the shrinking wall');
  me.alive = false;
  assert.equal(wallWarning(w, me), null);
});

test('the lunge cue: only on a head you would beat, with the lunge ready, in range and ahead', () => {
  const w = empty();
  const me = put(w, 0, 0, 0, 60, 'player');
  const small = put(w, 150, 0, Math.PI, 40);
  assert.deepEqual(cuesFor(w, me).map((c) => c.kind), ['lunge'], 'a 50% bigger snake wins the head-to-head');
  small.mass = 51;
  assert.equal(cuesFor(w, me)[0]?.kind === 'lunge', false, 'at 60/51 (less than 20% bigger) there is no lunge cue');
  small.mass = 50;
  assert.equal(cuesFor(w, me)[0]?.kind, 'lunge', 'exactly 20% bigger counts');
  small.mass = 40;
  me.lungeCd = 1;
  assert.notEqual(cuesFor(w, me)[0]?.kind, 'lunge', 'lunge on cooldown');
  me.lungeCd = 0;
  small.x = CUE.lungeRange + 30;
  assert.notEqual(cuesFor(w, me)[0]?.kind, 'lunge', 'too far');
  small.x = 150;
  small.y = 0;
  me.angle = Math.PI;
  assert.notEqual(cuesFor(w, me)[0]?.kind, 'lunge', 'behind you');
  me.angle = 0;
  me.mass = START_MASS + 1;
  small.mass = START_MASS - 5;
  assert.notEqual(cuesFor(w, me)[0]?.kind, 'lunge', 'too small to afford a lunge');
});

test('without a lunge target, rings go on the glowing tail tips of nearby snakes that can be bitten', () => {
  const w = empty();
  const me = put(w, 0, 0, 0, 40, 'player');
  // A short snake whose head is far enough away that it is not a lunge target (it is as big as you), with its tail close.
  const other = put(w, 120, 60, Math.PI / 2, 40);
  const cue = cuesFor(w, me);
  assert.equal(cue.length, 1);
  assert.equal(cue[0]?.kind, 'snip');
  const tailX = other.segs[(other.segCount - 1) * 2];
  assert.ok(cue[0] && Math.abs(cue[0].x - (tailX ?? 0)) < 0.01, 'the ring is on the tail tip, not the head');
  other.snipImmuneUntil = w.round.t + 1;
  assert.equal(cuesFor(w, me).length, 0, 'a tail that was just cut is safe: no ring');
  other.snipImmuneUntil = 0;
  other.spawnedAt = w.round.t;
  assert.equal(cuesFor(w, me).length, 0, 'a protected snake: no ring');
  other.spawnedAt = -100;
  assert.deepEqual(cuesFor(w, me, []), [], 'a lesson that allows no cues shows none');
  assert.deepEqual(cuesFor(w, me, ['lunge']), [], 'only the kinds a lesson allows');
});

test('training uses the live cues: the bite lesson rings the tail tip, the lunge lesson the head, the first two nothing', () => {
  assert.deepEqual(STEP_CUES.steer, []);
  assert.deepEqual(STEP_CUES.boost, []);
  assert.deepEqual(STEP_CUES.bite, ['snip']);
  assert.deepEqual(STEP_CUES.lunge, ['lunge']);
  const w = createTutorialWorld(5);
  const me = getSnake(w, w.playerId);
  assert.ok(me);
  const bite = beginStep(w, 'bite');
  const dummy = getSnake(w, bite.dummyId);
  assert.ok(dummy);
  // Walk up to its tail: the same rule as a live round gives a tail ring.
  const tx = dummy.segs[(dummy.segCount - 1) * 2] ?? 0;
  const ty = dummy.segs[(dummy.segCount - 1) * 2 + 1] ?? 0;
  me.x = tx - 70;
  me.y = ty;
  assert.equal(cuesFor(w, me, STEP_CUES.bite)[0]?.kind, 'snip');
  const w2 = createTutorialWorld(6);
  const me2 = getSnake(w2, w2.playerId);
  assert.ok(me2);
  const st = beginStep(w2, 'lunge');
  const target = getSnake(w2, st.dummyId);
  assert.ok(target);
  assert.ok(me2.mass >= target.mass * 1.2, 'the lunge dummy is one the player beats head to head');
  me2.x = target.x - 120 * Math.cos(me2.angle);
  me2.y = target.y - 120 * Math.sin(me2.angle);
  me2.angle = Math.atan2(target.y - me2.y, target.x - me2.x);
  assert.equal(cuesFor(w2, me2, STEP_CUES.lunge)[0]?.kind, 'lunge');
});

test('training pace: the arrow comes after 5 s and the step moves on by itself after 10 s', () => {
  assert.equal(ARROW_AFTER, 5);
  assert.equal(STEP_PATIENCE, 10);
  for (const step of TUTORIAL_STEPS) {
    const w = createTutorialWorld(8);
    const st = beginStep(w, step);
    let doneAt = -1;
    for (let i = 0; i < 12 / DT && doneAt < 0; i++) {
      // The player does nothing at all.
      stepWorld(w, { aim: Math.PI / 2, boost: false, lunge: false });
      if (stepDone(w, st, drainEvents(w), DT)) doneAt = st.t;
    }
    assert.ok(doneAt >= 9.9 && doneAt <= 10.1, `${step} moved on at ${doneAt.toFixed(1)} s`);
  }
});
