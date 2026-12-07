import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_R, BOT_RESPAWN_SECONDS, DT, START_MASS, SUDDEN_DEATH_SECONDS, WALL_MIN_FRACTION } from '../shared/snake/constants.ts';
import { killSnake } from '../shared/snake/combat.ts';
import { decodePath, encodePath } from '../shared/snake/replay.ts';
import { respawnPlayer, stepWorld } from '../shared/snake/step.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addReplayGhost, addSnake, createWorld, populate } from '../shared/snake/world.ts';

/** A short round, so Sudden Death starts early: at ROUND - SUDDEN_DEATH_SECONDS = 15 s. */
const ROUND = 60;
const SD_AT = ROUND - SUDDEN_DEATH_SECONDS;

const empty = (): World => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  w.mods.roundSeconds = ROUND;
  w.round.shieldRespawnAt = Infinity;
  return w;
};

const runTo = (w: World, t: number): void => {
  while (w.round.t < t - DT / 2 && !w.round.over) stepWorld(w);
};

/** A bot parked near the middle, away from the shrinking wall. */
const bot = (w: World, x: number): Snake => {
  const s = addSnake(w, 'bot', `b${w.snakes.length}`, null, 1);
  s.x = x;
  s.y = 0;
  s.mass = START_MASS;
  return s;
};

/** A ghost snake that sits still at (0, 200) and whose recorded player is dead from `deadFrom` to `deadTo` seconds. */
const ghostWithGap = (w: World, deadFrom: number, deadTo: number): Snake => {
  const flat: number[] = [];
  for (let i = 0; i <= ROUND * 10; i++) flat.push(0, 200, i >= deadFrom * 10 && i < deadTo * 10 ? 0 : 300);
  const path = decodePath(encodePath(flat));
  if (!path) throw new Error('bad test path');
  return addReplayGhost(w, { username: 'rec', path, runId: 'r1' });
};

test('the switch is off: in Sudden Death, bots and ghost snakes that are out stay out', () => {
  assert.equal(TUNING.suddenDeath.othersRespawn, false);
});

test('a bot that dies before Sudden Death still comes back as usual', () => {
  const w = empty();
  const b = bot(w, 100);
  runTo(w, 2);
  killSnake(w, b, null, 'wall');
  runTo(w, 2 + BOT_RESPAWN_SECONDS + 0.5);
  assert.ok(w.round.t < SD_AT);
  assert.equal(b.alive, true);
});

test('a bot that dies in Sudden Death never comes back, and one whose return was due in it stays out too', () => {
  const w = empty();
  const early = bot(w, 100);
  const late = bot(w, -100);
  // Dies just before Sudden Death: its comeback would land inside it.
  runTo(w, SD_AT - 1);
  killSnake(w, early, null, 'wall');
  runTo(w, SD_AT + 2);
  assert.equal(w.round.suddenDeath, true);
  killSnake(w, late, null, 'wall');
  runTo(w, ROUND);
  assert.equal(early.alive, false, 'a return that fell due in Sudden Death is cancelled');
  assert.equal(late.alive, false, 'killed in Sudden Death, out for good');
});

test('a ghost snake whose recorded player respawns comes back before Sudden Death but not during it', () => {
  const before = empty();
  const g1 = ghostWithGap(before, 5, 7);
  runTo(before, 6);
  assert.equal(g1.alive, false, 'recording says dead');
  runTo(before, 9);
  assert.equal(g1.alive, true, 'recording says back, before Sudden Death: back');

  const during = empty();
  const g2 = ghostWithGap(during, SD_AT + 2, SD_AT + 4);
  runTo(during, SD_AT + 3);
  assert.equal(g2.alive, false);
  runTo(during, ROUND);
  assert.equal(g2.alive, false, 'recording says back, but it is Sudden Death: stays out');
});

test('on the last life in Sudden Death a crash is handled as before: ghost reclaim, then the respawn card', () => {
  const w = empty();
  const p = addSnake(w, 'player', 'me', null);
  w.playerId = p.id;
  w.lives = 1;
  runTo(w, SD_AT + 1);
  killSnake(w, p, null, 'wall');
  assert.equal(p.alive, false, 'no Second Wind on the last life');
  assert.ok(w.ghost);
  // A saved reclaim brings you back; here, with the orbs gone, it fails and the round would end (no lives left).
  w.orbs.length = 0;
  runTo(w, SD_AT + 2 + TUNING.reclaim.seconds);
  assert.equal(w.ghost, null);
  assert.equal(w.lives, 0);
});

test('the player still respawns after an ordinary (non-Sudden-Death) death while lives are left', () => {
  const w = empty();
  const p = addSnake(w, 'player', 'me', null);
  w.playerId = p.id;
  runTo(w, SD_AT - 6);
  killSnake(w, p, null, 'wall');
  // Take the death orbs away so the ghost reclaim fails (costing a life); then the respawn card brings you back.
  w.orbs.length = 0;
  runTo(w, SD_AT - 5 + TUNING.reclaim.seconds);
  assert.equal(w.ghost, null);
  assert.equal(w.lives, TUNING.lives.perRound - 1);
  respawnPlayer(w);
  assert.equal(p.alive, true);
});

test('a full populated round: no bot respawns once Sudden Death starts, and the wall stops at WALL_MIN_FRACTION', () => {
  const w = createWorld(11);
  populate(w, null);
  const bots = new Set(w.snakes.filter((s) => s.kind === 'bot').map((s) => s.id));
  let sdSpawns = 0;
  let minWall = ARENA_R;
  let aliveAtSd = -1;
  while (!w.round.over) {
    stepWorld(w);
    for (const e of w.events.splice(0)) if (e.kind === 'spawn' && bots.has(e.snakeId) && w.round.suddenDeath) sdSpawns++;
    if (w.round.suddenDeath && aliveAtSd < 0) aliveAtSd = w.snakes.filter((s) => s.alive && bots.has(s.id)).length;
    minWall = Math.min(minWall, w.round.wallR);
  }
  const aliveAtEnd = w.snakes.filter((s) => s.alive && bots.has(s.id)).length;
  assert.equal(sdSpawns, 0, 'no bot spawned during Sudden Death');
  assert.ok(aliveAtEnd <= aliveAtSd, `field only thins: ${aliveAtSd} at the start of Sudden Death, ${aliveAtEnd} at the end`);
  assert.ok(Math.abs(minWall - ARENA_R * WALL_MIN_FRACTION) < 1, `wall stops at ${minWall}`);
  assert.equal(WALL_MIN_FRACTION, 0.45);
});
