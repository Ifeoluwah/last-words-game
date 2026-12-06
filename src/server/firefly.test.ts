import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_R, DT, START_MASS, lengthFor } from '../shared/snake/constants.ts';
import { fireflyFlickering } from '../shared/snake/firefly.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addSnake, createWorld, refreshBody } from '../shared/snake/world.ts';

const empty = (): World => {
  const w = createWorld(13);
  w.mods.ambientOrbs = 0;
  return w;
};

const put = (w: World, x: number, y: number, angle: number, mass = START_MASS): Snake => {
  const s = addSnake(w, 'ghost', `s${w.snakes.length}`, null, 1);
  s.x = x;
  s.y = y;
  s.angle = angle;
  s.aim = angle;
  s.mass = mass;
  s.peak = mass;
  s.trail = new Trail(x, y, angle, lengthFor(mass));
  s.spawnedAt = -100;
  refreshBody(s);
  return s;
};

const run = (w: World, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepWorld(w);
};

test('the field keeps up to TUNING.firefly.count fireflies out, placed inside the wall', () => {
  const w = empty();
  run(w, 1);
  assert.equal(w.fireflies.length, TUNING.firefly.count);
  for (const f of w.fireflies) assert.ok(Math.hypot(f.x, f.y) < w.round.wallR, `firefly out at ${Math.hypot(f.x, f.y)}`);
});

test('a firefly drifts slowly and does not flee a nearby snake', () => {
  const w = empty();
  run(w, 1);
  const f = w.fireflies[0];
  assert.ok(f);
  const x0 = f.x;
  const y0 = f.y;
  // Put a big snake right next to it: a fleeing pickup would dart away fast.
  put(w, f.x + 5, f.y, 0, 200);
  stepWorld(w);
  const moved = Math.hypot(f.x - x0, f.y - y0);
  assert.ok(moved < (TUNING.firefly.driftSpeed + 5) * DT * 1.5, `moved ${moved} in one tick, too fast for a drift`);
});

test('eating a firefly adds exactly the configured length and nothing else', () => {
  const w = empty();
  run(w, 1);
  const f = w.fireflies[0];
  assert.ok(f);
  const s = put(w, f.x, f.y, 0, 40);
  const massBefore = s.mass;
  stepWorld(w);
  assert.ok(Math.abs(s.mass - (massBefore + TUNING.firefly.growth)) < 0.01, `mass ${s.mass}`);
  const events = drainEvents(w);
  assert.ok(events.some((e) => e.kind === 'firefly' && e.snakeId === s.id));
});

test('a firefly lasts TUNING.firefly.lifeSeconds, flickering near the end, then fades on its own', () => {
  const w = empty();
  run(w, 1);
  const f = w.fireflies[0];
  assert.ok(f);
  const id = f.id;
  const bornAt = f.bornAt;
  assert.equal(fireflyFlickering(w, f), false);
  // Run up to just before the flicker starts, measured from when it was actually born.
  run(w, bornAt + TUNING.firefly.lifeSeconds - TUNING.firefly.flickerSeconds - 0.1 - w.round.t);
  const still = w.fireflies.find((o) => o.id === id);
  assert.ok(still, 'still around just before the flicker starts');
  assert.equal(fireflyFlickering(w, still), false);
  run(w, 0.2);
  const flickering = w.fireflies.find((o) => o.id === id);
  assert.ok(flickering && fireflyFlickering(w, flickering), 'flickering in the last stretch');
  run(w, TUNING.firefly.flickerSeconds + 0.1);
  assert.equal(w.fireflies.some((o) => o.id === id), false, 'faded away on its own, uncaught');
});

test('a new firefly appears a few seconds after one goes, and the field never holds more than count', () => {
  const w = empty();
  run(w, 1);
  const before = w.fireflies.length;
  const f = w.fireflies[0];
  assert.ok(f);
  const s = put(w, f.x, f.y, 0, 40);
  stepWorld(w); // eaten
  void s;
  assert.equal(w.fireflies.length, before - 1);
  run(w, TUNING.firefly.respawnSeconds - 0.3);
  assert.equal(w.fireflies.length, before - 1, 'not yet replaced');
  run(w, 0.6);
  assert.equal(w.fireflies.length, before, 'replaced a few seconds later');
  run(w, 3);
  assert.ok(w.fireflies.length <= TUNING.firefly.count, 'never more than the configured count');
});

test('fireflies spawn well inside the wall even late in a round (the wall has shrunk)', () => {
  const w = createWorld(13);
  w.mods.ambientOrbs = 0;
  w.round.wallR = ARENA_R * 0.4;
  run(w, 1);
  for (const f of w.fireflies) assert.ok(Math.hypot(f.x, f.y) < w.round.wallR, `firefly at ${Math.hypot(f.x, f.y)}, wall at ${w.round.wallR}`);
});

test('spawns favour the area near the player when one is in the round', () => {
  const w = createWorld(13);
  w.mods.ambientOrbs = 0;
  const player = put(w, 300, 0, 0, 40);
  w.playerId = player.id;
  w.fireflies.length = 0;
  w.fireflyRespawnAt = 0;
  let near = 0;
  for (let i = 0; i < 200; i++) {
    w.fireflies.length = 0;
    w.fireflyRespawnAt = 0;
    stepWorld(w);
    const f = w.fireflies[0];
    if (f && Math.hypot(f.x - player.x, f.y - player.y) < TUNING.firefly.playerRange * 1.3) near++;
  }
  assert.ok(near / 200 > 0.5, `only ${near}/200 spawned near the player`);
});

test('a firefly caught right as it would have faded still counts as caught, not expired', () => {
  const w = empty();
  run(w, 1);
  const f = w.fireflies[0];
  assert.ok(f);
  const id = f.id;
  const bornAt = f.bornAt;
  run(w, bornAt + TUNING.firefly.lifeSeconds - DT * 2 - w.round.t);
  const nearEnd = w.fireflies.find((o) => o.id === id);
  assert.ok(nearEnd, 'about to fade');
  const s = put(w, nearEnd.x, nearEnd.y, 0, 40);
  const massBefore = s.mass;
  stepWorld(w);
  assert.ok(s.mass > massBefore, 'still caught it in time');
});
