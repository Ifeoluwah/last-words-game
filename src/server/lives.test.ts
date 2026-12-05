import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, START_MASS, lengthFor } from '../shared/snake/constants.ts';
import { killSnake } from '../shared/snake/combat.ts';
import { maxScoreFor, survivorBonus } from '../shared/snake/score.ts';
import { drainEvents, respawnPlayer, stepWorld } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addSnake, createWorld, refreshBody } from '../shared/snake/world.ts';

const human = (w: World): Snake => {
  const s = addSnake(w, 'player', 'me', null, 1);
  w.playerId = s.id;
  s.x = 0;
  s.y = 0;
  s.angle = 0;
  s.mass = 60;
  s.peak = 60;
  s.trail = new Trail(0, 0, 0, lengthFor(60));
  s.spawnedAt = -100;
  refreshBody(s);
  return s;
};
const failReclaim = (w: World): void => {
  // Move the dead player's orbs out of reach, then let the ghost's clock run out.
  for (const o of w.orbs) if (o.owner !== undefined) { o.x = 700; o.y = 700; }
  for (let i = 0; i < Math.round((TUNING.reclaim.seconds + 0.3) / DT); i++) stepWorld(w, { aim: 0, boost: false, lunge: false });
};

test('you start a round with 3 lives; a failed reclaim costs one, a saved one costs none', () => {
  const w = createWorld(5);
  w.mods.ambientOrbs = 0;
  assert.equal(w.lives, 3);
  const me = human(w);
  killSnake(w, me, null, 'wall');
  // Reclaim at once: stand the ghost on its own orbs.
  for (let i = 0; i < 120 && w.ghost; i++) stepWorld(w, { aim: Math.PI, boost: false, lunge: false });
  assert.equal(drainEvents(w).some((e) => e.kind === 'revive'), true);
  assert.equal(w.lives, 3, 'saved: no life lost');
  killSnake(w, me, null, 'wall');
  failReclaim(w);
  const failed = drainEvents(w).find((e) => e.kind === 'reclaim-failed');
  assert.ok(failed && failed.kind === 'reclaim-failed' && failed.lives === 2);
  assert.equal(w.lives, 2);
});

test('with no lives left you cannot respawn, and bots and ghost snakes never use lives', () => {
  const w = createWorld(5);
  w.mods.ambientOrbs = 0;
  const me = human(w);
  const bot = addSnake(w, 'bot', 'b', null, 0.5);
  w.lives = 1;
  killSnake(w, bot, null, 'wall');
  assert.equal(w.lives, 1, 'a bot dying costs nothing');
  killSnake(w, me, null, 'wall');
  failReclaim(w);
  assert.equal(w.lives, 0);
  respawnPlayer(w);
  assert.equal(me.alive, false, 'out of lives: the round is over for you');
});

test('surviving to 0:00 pays a bonus per life left, and only if you are alive', () => {
  assert.equal(survivorBonus(true, 3), 3 * TUNING.lives.survivorBonus);
  assert.equal(survivorBonus(true, 1), TUNING.lives.survivorBonus);
  assert.equal(survivorBonus(true, 0), 0);
  assert.equal(survivorBonus(false, 3), 0);
  assert.equal(survivorBonus(true, 99), 3 * TUNING.lives.survivorBonus, 'cannot claim more than the starting lives');
  assert.ok(maxScoreFor(180) >= 3 * TUNING.lives.survivorBonus, 'the plausibility cap leaves room for the bonus');
  assert.equal(START_MASS > 0, true);
});
