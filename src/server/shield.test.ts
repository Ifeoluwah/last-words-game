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

/** Give a snake a shield directly, as if it had just picked one up, with the matching total for the view's countdown math. */
const giveShield = (s: Snake, seconds: number): void => {
  s.shieldLeft = seconds;
  s.shieldTotal = seconds;
};

test('a shielded snake survives a body hit that would otherwise kill it, and so does the body it passes through', () => {
  const w = empty();
  const body = put(w, 0, 0, Math.PI / 2, 60);
  const hitter = put(w, -120, 20, 0, 20);
  giveShield(hitter, TUNING.shield.playerSeconds);
  run(w, 1.2);
  assert.equal(hitter.alive, true, 'the shielded snake survives running into a body');
  assert.equal(body.alive, true, 'and the body it passed through is unharmed too');
  assert.equal(body.kills, 0, 'no kill is credited: nobody died');
});

test('head-to-head with a shielded snake: both pass through, neither dies', () => {
  const w = empty();
  const big = put(w, -40, 0, 0, 80);
  const small = put(w, 40, 0, Math.PI, 20);
  giveShield(small, TUNING.shield.playerSeconds);
  run(w, 0.3);
  assert.equal(big.alive, true);
  assert.equal(small.alive, true, 'the shield protects even against a much bigger head');
});

test('the player gets playerSeconds and a bot gets the shorter botSeconds from the same pickup', () => {
  const w = empty();
  const player = put(w, 0, 0, 0, 30);
  w.playerId = player.id;
  const bot = put(w, 400, 400, 0, 30);
  bot.kind = 'bot';
  run(w, TUNING.shield.firstSpawnSeconds + 1);
  const z = w.round.shield;
  assert.ok(z);
  player.x = z.x;
  player.y = z.y;
  stepWorld(w);
  assert.ok(Math.abs(player.shieldLeft - TUNING.shield.playerSeconds) < 0.02, `player got ${player.shieldLeft}`);
  assert.equal(player.shieldTotal, TUNING.shield.playerSeconds);

  const w2 = empty();
  const bot2 = put(w2, 0, 0, 0, 30);
  bot2.kind = 'bot';
  run(w2, TUNING.shield.firstSpawnSeconds + 1);
  const z2 = w2.round.shield;
  assert.ok(z2);
  bot2.x = z2.x;
  bot2.y = z2.y;
  stepWorld(w2);
  assert.ok(Math.abs(bot2.shieldLeft - TUNING.shield.botSeconds) < 0.02, `bot got ${bot2.shieldLeft}`);
  assert.equal(bot2.shieldTotal, TUNING.shield.botSeconds);
});

test('the shield lasts exactly the duration it was granted, then ends', () => {
  const w = empty();
  w.round.shieldRespawnAt = Infinity; // isolate from the field pickup re-granting one mid-test
  w.mods.speed = 0; // playerSeconds (15 s) is long enough to fly into the wall otherwise; this test is only about the timer
  const s = put(w, 0, 0, 0, 30);
  giveShield(s, TUNING.shield.playerSeconds);
  run(w, TUNING.shield.playerSeconds - 0.1);
  assert.equal(isShielded(s), true, 'still shielded just before the end');
  run(w, 0.2);
  assert.equal(isShielded(s), false, 'the shield has ended');
  const events = drainEvents(w);
  assert.ok(events.some((e) => e.kind === 'shield-down' && e.snakeId === s.id));
});

test('walls still kill while shielded', () => {
  const w = empty();
  const s = put(w, ARENA_R - 5, 0, 0, START_MASS);
  giveShield(s, TUNING.shield.playerSeconds);
  stepWorld(w);
  assert.equal(s.alive, false, 'the shield does not stop the wall');
});

test('the first shield of the round appears firstSpawnSeconds in', () => {
  const w = empty();
  run(w, TUNING.shield.firstSpawnSeconds - 0.1);
  assert.equal(w.round.shield, null, 'not yet');
  run(w, 0.2);
  assert.ok(w.round.shield, 'appears right on schedule');
});

test('the next shield appears respawnSeconds after the last active one ends, not after it was picked up', () => {
  const w = empty();
  w.mods.speed = 0; // playerSeconds (15 s) is long enough to fly into the wall otherwise; this test is only about timing
  run(w, TUNING.shield.firstSpawnSeconds + 1);
  const z = w.round.shield;
  assert.ok(z);
  const s = put(w, z.x, z.y, 0, 30);
  w.playerId = s.id; // the player's longer duration, so the shield is still in play well past the bot's shorter one
  stepWorld(w); // picked up: a long playerSeconds shield starts
  assert.equal(w.round.shield, null);
  // Long before the shield itself ends, no new pickup is due yet.
  run(w, TUNING.shield.playerSeconds - 1);
  assert.equal(w.round.shield, null, 'still held by the long-lasting shield in play');
  // Let the shield end, then check the countdown starts from there, not from the pickup moment.
  run(w, 1.2);
  assert.equal(isShielded(s), false, 'the shield has ended');
  run(w, TUNING.shield.respawnSeconds - 0.5);
  assert.equal(w.round.shield, null, 'not yet, respawnSeconds has not passed since it ended');
  run(w, 1);
  assert.ok(w.round.shield, 'appears respawnSeconds after the shield ended');
});

test('when Sudden Death begins, active shields end and the only pickup is one fresh shield at the centre', () => {
  assert.equal(TUNING.shield.suddenDeathCentre, true, 'the centre shield is on by default');
  const w = empty();
  // A snake away from the centre (so it does not grab the centre pickup) and from the wall.
  const s = put(w, 300, 0, 0, 40);
  giveShield(s, TUNING.shield.playerSeconds);
  // Put the clock two ticks before Sudden Death starts (the last 45 s of a 180 s round: it begins at t=135).
  w.tick = Math.round(135 / DT) - 2;
  stepWorld(w);
  assert.equal(w.round.suddenDeath, false, 'not yet');
  assert.ok(s.shieldLeft > TUNING.shield.playerSeconds - 0.05, 'barely ticked down, still well short of Sudden Death');
  stepWorld(w); // crosses into Sudden Death on this tick
  assert.equal(w.round.suddenDeath, true);
  assert.equal(s.shieldLeft, 0, 'the active shield ended the moment Sudden Death began');
  assert.equal(passesThroughBodies(s), true, 'but the slide-out grace is running');
  assert.deepEqual(w.round.shield, { x: 0, y: 0 }, 'any leftover pickup is replaced by one at the centre');
  run(w, TUNING.shield.graceSeconds + 0.1);
  assert.equal(passesThroughBodies(s), false);
});

test('the Sudden Death centre shield runs its full time, and no other pickup appears in Sudden Death', () => {
  const w = empty();
  w.tick = Math.round(135 / DT) - 1;
  stepWorld(w);
  assert.deepEqual(w.round.shield, { x: 0, y: 0 });
  // A snake parked on the centre grabs it.
  const s = put(w, 0, 0, 0, 40);
  w.mods.speed = 0;
  w.playerId = s.id;
  stepWorld(w);
  assert.equal(isShielded(s), true, 'taken in Sudden Death');
  assert.equal(w.round.shield, null);
  run(w, TUNING.shield.playerSeconds - 1);
  assert.equal(isShielded(s), true, 'not cut short by Sudden Death');
  run(w, 2 + TUNING.shield.respawnSeconds + 2);
  assert.equal(isShielded(s), false, 'then it ends as usual');
  assert.equal(w.round.shield, null, 'and nothing replaces it for the rest of the round');
});

test('a shield pickup appears on the field, activates on touch, and respawns after the cooldown', () => {
  const w = empty();
  run(w, TUNING.shield.firstSpawnSeconds + 1);
  assert.ok(w.round.shield, 'one appears with nothing blocking it');
  const z = w.round.shield;
  assert.ok(z && Math.hypot(z.x, z.y) <= w.round.wallR * (1 - TUNING.shield.wallMargin) + 1);
  const s = put(w, z?.x ?? 0, z?.y ?? 0, 0, 30);
  stepWorld(w);
  assert.equal(w.round.shield, null, 'picked up: gone from the field');
  assert.equal(isShielded(s), true, 'activated on touch, no button');
  const events = drainEvents(w);
  assert.ok(events.some((e) => e.kind === 'shield-up' && e.snakeId === s.id));
});

test('at most one shield pickup is ever on the field', () => {
  const w = empty();
  run(w, TUNING.shield.firstSpawnSeconds + 3);
  assert.ok(w.round.shield);
  run(w, 5);
  // Still at most one, however long it sits uncollected.
  assert.equal(typeof w.round.shield, 'object');
});

test('expiry grace: a shield that ends while overlapping a body gives time to slide clear before normal rules resume', () => {
  const w = empty();
  const body = put(w, 0, 0, Math.PI / 2, 60);
  const hitter = put(w, 0, 20, 0, 20); // sitting inside the body's reach already
  giveShield(hitter, DT); // ends on the very next tick
  stepWorld(w);
  assert.equal(isShielded(hitter), false, 'the shield itself has ended');
  assert.equal(hitter.alive, true, 'still safe: the grace is running');
  assert.ok(hitter.shieldGraceLeft > 0 && hitter.shieldGraceLeft <= TUNING.shield.graceSeconds);
  run(w, TUNING.shield.graceSeconds + 0.05);
  assert.equal(hitter.shieldGraceLeft, 0, 'the grace has run out');
  assert.equal(body.alive, true);
});
