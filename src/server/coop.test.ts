import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lengthFor } from '../shared/snake/constants.ts';
import { takeSnip } from '../shared/snake/combat.ts';
import { addLiveSnake } from '../shared/snake/liveWorld.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addSnake, createWorld, refreshBody } from '../shared/snake/world.ts';

const place = (s: Snake, x: number, y: number, angle: number, mass: number): Snake => {
  s.alive = true;
  s.x = x;
  s.y = y;
  s.angle = angle;
  s.aim = angle;
  s.mass = mass;
  s.peak = mass;
  s.trail = new Trail(x, y, angle, lengthFor(mass));
  s.spawnedAt = -100;
  s.shieldLeft = 0;
  refreshBody(s);
  return s;
};

/** You, heading right into your friend's long body lying across your path. Bots are taken out of the way. */
const crash = (coop: boolean): { w: World; me: Snake; friend: Snake } => {
  const w = createWorld(5);
  w.mods.ambientOrbs = 0;
  w.coop = coop;
  w.round.shieldRespawnAt = Infinity;
  w.round.magnetRespawnAt = Infinity;
  w.round.bladeRespawnAt = Infinity;
  const me = place(addSnake(w, 'player', 'me', null, 1), -40, 0, 0, 30);
  w.playerId = me.id;
  const friend = place(addLiveSnake(w, { p: 2, n: 'bob' }), 0, 90, Math.PI / 2, 80);
  // A live snake is moved only by its owner's states; keep it lying still across your path.
  if (friend.live) friend.live.buf.length = 0;
  return { w, me, friend };
};

/** Drive straight on; returns how many times you died on the way. */
const drive = (w: World, me: Snake, steps: number): number => {
  let deaths = 0;
  for (let i = 0; i < steps; i++) {
    stepWorld(w, { aim: 0, boost: false, lunge: false });
    deaths += drainEvents(w).filter((e) => e.kind === 'death' && e.snakeId === me.id).length;
  }
  return deaths;
};

test('rivalry: driving into your friend body kills you, as with anyone', () => {
  const { w, me } = crash(false);
  assert.equal(drive(w, me, 40), 1);
});

test('co-op: you pass straight through your friend, both ways, and nobody dies', () => {
  const { w, me, friend } = crash(true);
  assert.equal(drive(w, me, 40), 0, 'no friendly fire');
  assert.equal(me.alive, true);
  assert.ok(me.x > 20, 'you went through');
  assert.equal(friend.alive, true);
});

test('co-op: your friend cannot snip your tail (a snip message from a partner is ignored); in rivalry it lands', () => {
  for (const coop of [true, false]) {
    const { w, me, friend } = crash(coop);
    const before = me.mass;
    takeSnip(w, me, friend);
    assert.equal(me.mass === before, coop, coop ? 'co-op: untouched' : 'rivalry: the snip lands');
  }
});
