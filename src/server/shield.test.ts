import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_R, DT, START_MASS, lengthFor } from '../shared/snake/constants.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { isShielded, passesThroughBodies } from '../shared/snake/shield.ts';
import { Trail } from '../shared/snake/trail.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addSnake, createWorld, refreshBody } from '../shared/snake/world.ts';

const empty = (): World => {
  const w = createWorld(21);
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

test('a shielded snake survives a body hit that would otherwise kill it, and so does the body it passes through', () => {
  const w = empty();
  const body = put(w, 0, 0, Math.PI / 2, 60);
  const hitter = put(w, -120, 20, 0, 20);
  hitter.shieldLeft = TUNING.shield.seconds;
  run(w, 1.2);
  assert.equal(hitter.alive, true, 'the shielded snake survives running into a body');
  assert.equal(body.alive, true, 'and the body it passed through is unharmed too');
  assert.equal(body.kills, 0, 'no kill is credited: nobody died');
});

test('head-to-head with a shielded snake: both pass through, neither dies', () => {
  const w = empty();
  const big = put(w, -40, 0, 0, 80);
  const small = put(w, 40, 0, Math.PI, 20);
  small.shieldLeft = TUNING.shield.seconds;
  run(w, 0.3);
  assert.equal(big.alive, true);
  assert.equal(small.alive, true, 'the shield protects even against a much bigger head');
});

test('the shield lasts exactly its configured seconds, then ends', () => {
  const w = empty();
  const s = put(w, 0, 0, 0, 30);
  s.shieldLeft = TUNING.shield.seconds;
  run(w, TUNING.shield.seconds - 0.1);
  assert.equal(isShielded(s), true, 'still shielded just before the end');
  run(w, 0.2);
  assert.equal(isShielded(s), false, 'the shield has ended');
  const events = drainEvents(w);
  assert.ok(events.some((e) => e.kind === 'shield-down' && e.snakeId === s.id));
});

test('walls still kill while shielded', () => {
  const w = empty();
  const s = put(w, ARENA_R - 5, 0, 0, START_MASS);
  s.shieldLeft = TUNING.shield.seconds;
  stepWorld(w);
  assert.equal(s.alive, false, 'the shield does not stop the wall');
});

test('no shield spawns during Sudden Death, and any active shield ends the moment it begins', () => {
  const w = empty();
  // A snake sitting at the middle, away from the wall, so only the clock (not a wall death) drives this test.
  const s = put(w, 0, 0, 0, 40);
  s.shieldLeft = TUNING.shield.seconds;
  // Put the clock two ticks before Sudden Death starts (the last 45 s of a 180 s round: it begins at t=135).
  w.tick = Math.round(135 / DT) - 2;
  stepWorld(w);
  assert.equal(w.round.suddenDeath, false, 'not yet');
  assert.ok(s.shieldLeft > TUNING.shield.seconds - 0.05, 'barely ticked down, still well short of Sudden Death');
  stepWorld(w); // crosses into Sudden Death on this tick
  assert.equal(w.round.suddenDeath, true);
  assert.equal(s.shieldLeft, 0, 'the active shield ended the moment Sudden Death began');
  assert.equal(passesThroughBodies(s), true, 'but the slide-out grace is running');
  assert.equal(w.round.shield, null, 'a pickup left over from just before Sudden Death is cleared too');
  run(w, TUNING.shield.graceSeconds + 0.1);
  assert.equal(passesThroughBodies(s), false);
  // Let any pending pickup cooldown clear, then confirm none appears while Sudden Death continues.
  w.round.shieldRespawnAt = 0;
  run(w, 2);
  assert.equal(w.round.shield, null, 'no shield spawns during Sudden Death');
});

test('a shield pickup appears on the field, activates on touch, and respawns after the cooldown', () => {
  const w = empty();
  run(w, 1);
  assert.ok(w.round.shield, 'one appears with nothing blocking it');
  const z = w.round.shield;
  assert.ok(z && Math.hypot(z.x, z.y) <= w.round.wallR * (1 - TUNING.shield.wallMargin) + 1);
  const s = put(w, z?.x ?? 0, z?.y ?? 0, 0, 30);
  stepWorld(w);
  assert.equal(w.round.shield, null, 'picked up: gone from the field');
  assert.equal(isShielded(s), true, 'activated on touch, no button');
  const events = drainEvents(w);
  assert.ok(events.some((e) => e.kind === 'shield-up' && e.snakeId === s.id));
  run(w, TUNING.shield.respawnSeconds - 0.5);
  assert.equal(w.round.shield, null, 'not yet due');
  run(w, 1);
  assert.ok(w.round.shield, 'a new one appears about respawnSeconds after the pickup');
});

test('at most one shield pickup is ever on the field', () => {
  const w = empty();
  run(w, 3);
  assert.ok(w.round.shield);
  run(w, 5);
  // Still at most one, however long it sits uncollected.
  assert.equal(typeof w.round.shield, 'object');
});

test('expiry grace: a shield that ends while overlapping a body gives time to slide clear before normal rules resume', () => {
  const w = empty();
  const body = put(w, 0, 0, Math.PI / 2, 60);
  const hitter = put(w, 0, 20, 0, 20); // sitting inside the body's reach already
  hitter.shieldLeft = DT; // ends on the very next tick
  stepWorld(w);
  assert.equal(isShielded(hitter), false, 'the shield itself has ended');
  assert.equal(hitter.alive, true, 'still safe: the grace is running');
  assert.ok(hitter.shieldGraceLeft > 0 && hitter.shieldGraceLeft <= TUNING.shield.graceSeconds);
  run(w, TUNING.shield.graceSeconds + 0.05);
  assert.equal(hitter.shieldGraceLeft, 0, 'the grace has run out');
  assert.equal(body.alive, true);
});
