import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_R, DT, START_MASS, lengthFor } from '../shared/snake/constants.ts';
import { killSnake } from '../shared/snake/combat.ts';
import { headReach } from '../shared/snake/hit.ts';
import { roundScore } from '../shared/snake/score.ts';
import { isShielded } from '../shared/snake/shield.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { GameEvent, Snake, SnakeKind, World } from '../shared/snake/types.ts';
import { addSnake, createWorld, refreshBody } from '../shared/snake/world.ts';

const ROUND = 60;

/** An empty arena on a short round; `sd` puts it in Sudden Death already. */
const arena = (sd: boolean): World => {
  const w = createWorld(41);
  w.mods.ambientOrbs = 0;
  w.mods.roundSeconds = ROUND;
  w.round.shieldRespawnAt = Infinity;
  w.round.magnetRespawnAt = Infinity;
  w.round.bladeRespawnAt = Infinity;
  if (sd) {
    // 16 s in, Sudden Death has begun (it starts 45 s before the end of a 60 s round).
    w.tick = Math.round(16 / DT);
    stepWorld(w);
    // Clear the Sudden Death centre shield, so it does not shield whoever sits at the middle.
    w.round.shield = null;
  }
  return w;
};

const put = (w: World, x: number, y: number, angle: number, mass: number, kind: SnakeKind = 'bot'): Snake => {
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

test('Second Wind: a crash in Sudden Death spends one life and carries on in place at 75% length, phasing', () => {
  const w = arena(true);
  assert.equal(w.round.suddenDeath, true);
  const me = put(w, 100, 50, 0, 80, 'player');
  const lives = w.lives;
  killSnake(w, me, null, 'body');
  assert.equal(me.alive, true, 'not dead');
  assert.equal(w.lives, lives - 1, 'one life spent');
  assert.ok(Math.abs(me.mass - 80 * TUNING.secondWind.massFraction) < 1e-9, `length ${me.mass}`);
  assert.deepEqual([me.x, me.y], [100, 50], 'in place');
  assert.equal(isShielded(me), true, 'phasing');
  assert.equal(me.shieldLeft, TUNING.secondWind.phaseSeconds);
  assert.equal(w.ghost, null, 'no ghost reclaim');
  const ev = drainEvents(w);
  assert.ok(ev.some((e) => e.kind === 'second-wind' && e.lives === lives - 1));
  assert.ok(!ev.some((e) => e.kind === 'death'), 'no death');
});

test('Second Wind in a real crash: the phase carries you through the body you hit, and lasts its 2.5 s', () => {
  const w = arena(true);
  put(w, 0, 0, Math.PI / 2, 60);
  const me = put(w, -60, -40, 0, 40, 'player');
  const ev: GameEvent[] = [];
  for (let i = 0; i < 30; i++) {
    stepWorld(w, { aim: 0, boost: false, lunge: false });
    ev.push(...drainEvents(w));
  }
  assert.equal(ev.filter((e) => e.kind === 'second-wind').length, 1, 'one crash, one Second Wind');
  assert.equal(me.alive, true);
  for (let i = 0; i < Math.round(TUNING.secondWind.phaseSeconds / DT); i++) stepWorld(w, { aim: 0, boost: false, lunge: false });
  assert.equal(isShielded(me), false, 'the phase is over');
  assert.equal(me.alive, true, 'and you got clear');
});

test('no Second Wind with no life to spare: on the last life (or none) you die as before', () => {
  for (const lives of [1, 0]) {
    const w = arena(true);
    const me = put(w, 100, 50, 0, 80, 'player');
    w.lives = lives;
    killSnake(w, me, null, 'body');
    assert.equal(me.alive, false, `${lives} lives: dead`);
    assert.equal(w.lives, lives, 'no life spent by the crash itself');
  }
});

test('outside Sudden Death the old rules apply: death, ghost reclaim, no life spent yet', () => {
  const w = arena(false);
  const me = put(w, 100, 50, 0, 80, 'player');
  const lives = w.lives;
  killSnake(w, me, null, 'body');
  assert.equal(me.alive, false);
  assert.ok(w.ghost, 'ghost reclaim');
  assert.equal(w.lives, lives);
});

test('bots get no Second Wind', () => {
  const w = arena(true);
  put(w, 500, 500, 0, 20, 'player');
  const bot = put(w, 100, 50, 0, 80);
  killSnake(w, bot, null, 'body');
  assert.equal(bot.alive, false);
});

test('the score is your best moment: a Second Wind (or a death) never lowers it', () => {
  const w = arena(true);
  const me = put(w, 100, 50, 0, 120, 'player');
  me.kills = 2;
  const before = roundScore(me.peak, me.kills, me.snips);
  killSnake(w, me, null, 'body');
  assert.ok(me.mass < 120);
  assert.equal(roundScore(me.peak, me.kills, me.snips), before, 'peak and kills unchanged');
  w.lives = 1;
  killSnake(w, me, null, 'wall');
  assert.equal(me.alive, false);
  assert.equal(roundScore(me.peak, me.kills, me.snips), before);
});

test('forgiving wall: the edge of the head touching the wall is safe; the head centre crossing it kills', () => {
  const w = arena(false);
  // Head edge over the line, centre still inside: no move this tick (speed 0).
  w.mods.speed = 0;
  const graze = put(w, ARENA_R - 2, 0, 0, START_MASS);
  assert.ok(graze.x + headReach(graze) > ARENA_R, 'the head edge is past the wall line');
  stepWorld(w);
  assert.equal(graze.alive, true, 'a graze is safe');
  const cross = put(w, 0, ARENA_R + 0.5, Math.PI / 2, START_MASS);
  stepWorld(w);
  assert.equal(cross.alive, false, 'centre past the line: the wall kills');
  assert.equal(TUNING.collision.wallEdge, 0);
});
