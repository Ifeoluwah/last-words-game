import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ARENA_R, DT, START_MASS, SUDDEN_DEATH_SECONDS, lengthFor } from '../shared/snake/constants.ts';
import { killSnake } from '../shared/snake/combat.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import { ORB } from '../shared/snake/types.ts';
import type { GameEvent, Snake, SnakeKind, World } from '../shared/snake/types.ts';
import { addOrb, addSnake, createWorld, refreshBody } from '../shared/snake/world.ts';

/** An empty arena: no food, no pickups unless a test puts one down. */
const empty = (): World => {
  const w = createWorld(31);
  w.mods.ambientOrbs = 0;
  w.round.shieldRespawnAt = Infinity;
  w.round.magnetRespawnAt = Infinity;
  w.round.bladeRespawnAt = Infinity;
  return w;
};

const put = (w: World, x: number, y: number, angle: number, mass = START_MASS, kind: SnakeKind = 'bot'): Snake => {
  const s = addSnake(w, kind, `s${w.snakes.length}`, null, 1);
  s.x = x;
  s.y = y;
  s.angle = angle;
  s.aim = angle;
  s.mass = mass;
  s.peak = mass;
  s.trail = new Trail(x, y, angle, lengthFor(mass));
  s.spawnedAt = -100;
  s.thinkAt = Infinity;
  refreshBody(s);
  if (kind === 'player') w.playerId = s.id;
  return s;
};

const run = (w: World, seconds: number, events: GameEvent[] = []): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    stepWorld(w);
    events.push(...drainEvents(w));
  }
};

const straight = { aim: 0, boost: false, lunge: false };

test('the magnet pulls food and death loot into the player, and runs for its time', () => {
  const w = empty();
  const me = put(w, -600, 0, 0, 20, 'player');
  w.round.magnet = { x: me.x, y: me.y };
  stepWorld(w, straight);
  assert.ok(me.magnetLeft > 0, 'taken on touch');
  assert.equal(w.round.magnet, null);
  // Food and loot well beyond normal reach, beside the head.
  addOrb(w, me.x + 40, me.y + 200, 1, ORB.AMBIENT);
  addOrb(w, me.x + 40, me.y - 220, 3, ORB.LOOT);
  const before = me.mass;
  for (let i = 0; i < 90; i++) stepWorld(w, straight);
  assert.equal(w.orbs.length, 0, 'both eaten');
  assert.ok(me.mass > before + 3.5);
  run(w, TUNING.magnet.seconds);
  assert.equal(me.magnetLeft, 0, 'over after its seconds');
});

test("the magnet never pulls the player's own reclaim orbs", () => {
  const w = empty();
  const me = put(w, -600, 0, 0, 20, 'player');
  me.magnetLeft = TUNING.magnet.seconds;
  addOrb(w, me.x + 40, me.y + 200, 2, ORB.LOOT, me.id);
  stepWorld(w, straight);
  const o = w.orbs[0];
  assert.ok(o);
  assert.equal(o.y, me.y + 200, 'did not move');
});

test('the magnet (and the blade) end the moment the player dies, before the ghost reclaim', () => {
  const w = empty();
  const me = put(w, -600, 0, 0, 40, 'player');
  me.magnetLeft = TUNING.magnet.seconds;
  me.bladeLeft = TUNING.blade.seconds;
  killSnake(w, me, null, 'wall');
  assert.equal(me.magnetLeft, 0);
  assert.equal(me.bladeLeft, 0);
  assert.ok(w.ghost, 'the reclaim is under way');
  const kinds = drainEvents(w).map((e) => (e.kind === 'power-down' ? e.power : e.kind));
  assert.ok(kinds.indexOf('magnet') < kinds.indexOf('death') && kinds.includes('blade'));
  assert.ok(w.round.magnetRespawnAt < Infinity, 'the next one is scheduled');
});

test('bots never pick up the magnet or the blade', () => {
  const w = empty();
  put(w, 500, 500, 0, 20, 'player');
  const bot = put(w, -300, 0, 0, 30);
  w.round.magnet = { x: bot.x, y: bot.y };
  w.round.blade = { x: bot.x + 5, y: bot.y };
  run(w, 0.5);
  assert.equal(bot.magnetLeft, 0);
  assert.equal(bot.bladeLeft, 0);
  assert.ok(w.round.magnet && w.round.blade, 'still on the field');
});

test('pickups spawn on schedule, one of each, in safe spots, and only in a round with a player', () => {
  const w = createWorld(5);
  w.mods.ambientOrbs = 0;
  put(w, 0, 0, 0, 20, 'player');
  run(w, TUNING.blade.firstSpawnSeconds + 0.5);
  const spots = [w.round.shield, w.round.magnet, w.round.blade];
  for (const z of spots) {
    assert.ok(z);
    assert.ok(Math.hypot(z.x, z.y) <= ARENA_R * (1 - TUNING.pickups.wallMargin) + 1, 'not by the wall');
  }
  const title = createWorld(5);
  run(title, TUNING.blade.firstSpawnSeconds + 0.5);
  assert.equal(title.round.magnet, null, 'no player (the title screen): none');
  assert.equal(title.round.blade, null);
});

test('a shielded snake passes through snakes, both ways', () => {
  const w = empty();
  const body = put(w, 0, 0, Math.PI / 2, 60);
  const me = put(w, -120, 20, 0, 20, 'player');
  me.shieldLeft = TUNING.shield.playerSeconds;
  me.shieldTotal = me.shieldLeft;
  run(w, 1.2);
  assert.equal(me.alive, true);
  assert.equal(body.alive, true);
});

test('a shielded snake bounces off the wall, turned well inward, with one bounce event', () => {
  const w = empty();
  const s = put(w, ARENA_R - 30, 0, 0, START_MASS);
  s.shieldLeft = TUNING.shield.playerSeconds;
  const ev: GameEvent[] = [];
  run(w, 0.5, ev);
  assert.equal(s.alive, true, 'the wall did not kill it');
  assert.equal(ev.filter((e) => e.kind === 'shield-bounce').length, 1);
  assert.ok(Math.cos(s.angle) < 0, 'heading back in');
});

test('a near-parallel scrape along the wall: one bounce, and the new heading points at least bounceMinDegrees inward', () => {
  const w = empty();
  const deg = Math.PI / 180;
  // Right at the wall at angle 0, heading almost along it (2 degrees outward of the tangent).
  const s = put(w, ARENA_R - 9, 0, Math.PI / 2 - 2 * deg, START_MASS);
  s.shieldLeft = TUNING.shield.playerSeconds;
  const ev: GameEvent[] = [];
  let at = -1;
  for (let i = 0; i < 60 && at < 0; i++) {
    stepWorld(w);
    ev.push(...drainEvents(w));
    if (ev.some((e) => e.kind === 'shield-bounce')) at = i;
  }
  assert.ok(at >= 0, 'it touched the wall and bounced');
  const inward = Math.atan2(-s.y, -s.x);
  const off = Math.abs(Math.atan2(Math.sin(s.angle - inward), Math.cos(s.angle - inward)));
  assert.ok(off <= (90 - TUNING.shield.bounceMinDegrees) * deg + 1e-9, `${off / deg} degrees off straight in`);
  run(w, 0.4, ev);
  assert.equal(ev.filter((e) => e.kind === 'shield-bounce').length, 1, 'a single bounce');
  assert.equal(s.alive, true);
});

test('the wall still kills an unshielded snake', () => {
  const w = empty();
  const s = put(w, ARENA_R - 5, 0, 0, START_MASS);
  stepWorld(w);
  assert.equal(s.alive, false);
});

test('the blade: head on a body kills that snake, the blade lives, and the loot is gold and doubled', () => {
  const w = empty();
  const body = put(w, 0, 0, Math.PI / 2, 60);
  const me = put(w, -120, 20, 0, 20, 'player');
  me.bladeLeft = TUNING.blade.seconds;
  const ev: GameEvent[] = [];
  run(w, 1.2, ev);
  assert.equal(me.alive, true, 'the blade snake survives');
  assert.equal(body.alive, false, 'the body it touched is sliced');
  const death = ev.find((e) => e.kind === 'death');
  assert.ok(death?.kind === 'death' && death.cause === 'slice' && death.killerId === me.id);
  const gold = w.orbs.filter((o) => o.gold);
  assert.ok(gold.length > 0 && gold.every((o) => o.kind === ORB.LOOT));
  const value = w.orbs.reduce((a, o) => a + o.v, 0) + (me.mass - 20);
  assert.ok(value > 60 * 0.75 * TUNING.blade.lootMul * 0.95, `loot worth ${value}`);
});

test('the blade wins head-to-head against an unshielded snake, even a much bigger one', () => {
  const w = empty();
  const big = put(w, 40, 0, Math.PI, 120);
  const me = put(w, -40, 0, 0, 15, 'player');
  me.bladeLeft = TUNING.blade.seconds;
  run(w, 0.3);
  assert.equal(me.alive, true);
  assert.equal(big.alive, false);
});

test('a shielded snake cannot be sliced: head or body, they pass through each other', () => {
  const w = empty();
  const body = put(w, 0, 0, Math.PI / 2, 60);
  body.shieldLeft = 30;
  const me = put(w, -120, 20, 0, 20, 'player');
  me.bladeLeft = TUNING.blade.seconds;
  run(w, 1.2);
  assert.equal(body.alive, true);
  assert.equal(me.alive, true);

  const w2 = empty();
  const other = put(w2, 40, 0, Math.PI, 20);
  other.shieldLeft = 30;
  const me2 = put(w2, -40, 0, 0, 20, 'player');
  me2.bladeLeft = TUNING.blade.seconds;
  run(w2, 0.3);
  assert.equal(other.alive, true);
  assert.equal(me2.alive, true);
});

test('the blade ends when Sudden Death starts, and none spawns during it', () => {
  const w = empty();
  w.mods.roundSeconds = 60;
  const me = put(w, 0, 0, 0, 20, 'player');
  me.thinkAt = Infinity;
  w.round.bladeRespawnAt = 0;
  run(w, 0.1);
  assert.ok(w.round.blade, 'one is out before Sudden Death');
  const sd = 60 - SUDDEN_DEATH_SECONDS;
  run(w, sd - 1);
  me.bladeLeft = TUNING.blade.seconds;
  run(w, 1.5);
  assert.equal(w.round.suddenDeath, true);
  assert.equal(me.bladeLeft, 0, 'a running blade ends');
  assert.equal(w.round.blade, null, 'the one on the field is gone');
  w.round.bladeRespawnAt = 0;
  run(w, 5);
  assert.equal(w.round.blade, null, 'and none appears');
});

test('removed pickups no longer exist: no fireflies, and boost drops are ordinary food', () => {
  const files = [...readdirSync('src/shared/snake').map((f) => `src/shared/snake/${f}`), ...readdirSync('src/client').filter((f) => f.endsWith('.ts')).map((f) => `src/client/${f}`)];
  for (const f of files) if (f.endsWith('.ts')) assert.ok(!/firefl/i.test(readFileSync(f, 'utf8')), `${f} mentions fireflies`);
  assert.ok(!('firefly' in TUNING));
  assert.deepEqual(Object.keys(ORB).sort(), ['AMBIENT', 'LOOT']);
  const w = empty();
  const me = put(w, -500, 0, 0, 40, 'player');
  run(w, 1.5);
  for (let i = 0; i < 90; i++) stepWorld(w, { aim: 0, boost: true, lunge: false });
  assert.ok(me.mass < 40 && w.orbs.length > 0 && w.orbs.every((o) => o.kind === ORB.AMBIENT));
});
