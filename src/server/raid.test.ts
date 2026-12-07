import { test } from 'node:test';
import assert from 'node:assert/strict';
import { START_MASS, lengthFor, radiusFor } from '../shared/snake/constants.ts';
import { killSnake } from '../shared/snake/combat.ts';
import { isRaidBoss, withRaidBoss } from '../shared/snake/raid.ts';
import { Trail } from '../shared/snake/trail.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import { ORB } from '../shared/snake/types.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addReplayGhost, createWorld, populate, refreshBody } from '../shared/snake/world.ts';
import type { GhostSpec } from '../shared/snake/world.ts';

// The Daily Raid Boss: yesterday's champion's ghost, 1.5x as thick, gold, worth 3x loot; once per round, never in a
// player's first-ever round.
const path = new Int16Array([0, 0, 40, 10, 0, 40]);
const CHAMP: GhostSpec = { username: 'champ', path, runId: 'u-champ' };
const OTHER: GhostSpec = { username: 'other', path, runId: 'u-other' };
const specs = [CHAMP, OTHER];

const place = (s: Snake, mass: number): void => {
  s.alive = true;
  s.x = 100;
  s.y = 0;
  s.angle = 0;
  s.aim = 0;
  s.mass = mass;
  s.trail = new Trail(100, 0, 0, lengthFor(mass));
  s.spawnedAt = -100;
  refreshBody(s);
};

const lootOf = (w: World): number => w.orbs.filter((o) => o.kind === ORB.LOOT).reduce((a, o) => a + o.v, 0);

test('raid boss: only the champion, only one, and not in your first-ever round', () => {
  assert.deepEqual(withRaidBoss(specs, 'champ', 0).map((g) => g.boss), [false, false], 'first round: no boss');
  assert.deepEqual(withRaidBoss(specs, 'champ', 1).map((g) => g.boss), [true, false]);
  assert.deepEqual(withRaidBoss(specs, null, 5).map((g) => g.boss), [false, false], 'no champion yesterday');
  assert.deepEqual(withRaidBoss([...specs, CHAMP], 'champ', 3).filter((g) => g.boss).length, 1, 'one boss per round');
  const w = createWorld(4);
  w.mods.ambientOrbs = 0;
  populate(w, 'me', withRaidBoss(specs, 'champ', 3));
  assert.deepEqual(w.snakes.filter(isRaidBoss).map((s) => s.name), ['u/champ']);
});

test('raid boss: 1.5x as thick (drawn and hit) as a snake of the same length', () => {
  const w = createWorld(5);
  const boss = addReplayGhost(w, { ...CHAMP, boss: true });
  const plain = addReplayGhost(w, OTHER);
  place(boss, 60);
  place(plain, 60);
  assert.equal(boss.r, radiusFor(60) * TUNING.raidBoss.scale);
  assert.equal(plain.r, radiusFor(60));
  assert.equal(boss.segCount, plain.segCount, 'same length');
});

test('raid boss: taken down, it drops 3x the loot, all gold, and stays down for the rest of the round', () => {
  const normal = createWorld(6);
  normal.mods.ambientOrbs = 0;
  const a = addReplayGhost(normal, OTHER);
  place(a, 80);
  killSnake(normal, a, null, 'body');
  const w = createWorld(6);
  w.mods.ambientOrbs = 0;
  const boss = addReplayGhost(w, { ...CHAMP, boss: true });
  place(boss, 80);
  killSnake(w, boss, null, 'body');
  assert.ok(Math.abs(lootOf(w) - lootOf(normal) * TUNING.raidBoss.lootMul) < 1e-6, `${lootOf(w)} vs ${lootOf(normal)}`);
  assert.ok(w.orbs.filter((o) => o.kind === ORB.LOOT).every((o) => o.gold), 'gold loot');
  assert.equal(normal.orbs.some((o) => o.gold), false);
  assert.equal(boss.replay?.slain, true, 'once per round: a slain ghost does not come back');
  assert.ok(START_MASS > 0);
});
