import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../shared/snake/constants.ts';
import { PathRecorder, decodePath, encodePath, pathProblem, poseAt, sampleCount } from '../shared/snake/replay.ts';
import { stepWorld, drainEvents } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import { addSnake, createWorld, populate, refreshBody } from '../shared/snake/world.ts';
import type { World } from '../shared/snake/types.ts';

/** A straight run along the x axis: 80 units a second, ten samples a second, with a gap of dead samples if asked. */
const line = (seconds: number, y: number, deadFrom = -1, deadTo = -1): Int16Array => {
  const n = Math.round(seconds * 10) + 1;
  const flat: number[] = [];
  for (let i = 0; i < n; i++) flat.push(-400 + i * 8, y, i >= deadFrom && i < deadTo ? 0 : 300);
  const p = decodePath(encodePath(flat));
  if (!p) throw new Error('bad test path');
  return p;
};
const run = (w: World, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepWorld(w, undefined);
};

test('a path survives the wire, and bad paths are refused', () => {
  const p = line(10, 5);
  assert.equal(sampleCount(p), 101);
  assert.equal(pathProblem(p, 10), null);
  assert.equal(pathProblem(p, 60), 'wrong length');
  assert.equal(pathProblem(decodePath(encodePath([0, 0, 100, 500, 0, 100])) ?? p, 0.1), 'too fast');
  assert.equal(pathProblem(decodePath(encodePath([5000, 0, 100, 5000, 0, 100])) ?? p, 0.1), 'out of range');
  assert.equal(decodePath('not base64!!'), null);
  assert.equal(decodePath(encodePath([1, 2, 3, 4])), null, 'not a whole number of samples');
  assert.equal(decodePath(42), null);
});

test('the recorder keeps ten samples a second and marks death as mass 0', () => {
  const r = new PathRecorder();
  for (let t = 0; t <= 60; t++) r.tick(t, t < 30 ? { x: t, y: 0, mass: 12.34 } : null);
  assert.equal(r.count, 11);
  const p = decodePath(r.encode());
  assert.ok(p);
  assert.equal(p[2], 123);
  assert.equal(p[3 * 5 + 2], 0, 'dead from tick 30');
});

test('a replayed run moves like the recording, then leaves when it ends', () => {
  const p = line(5, 0);
  assert.ok(poseAt(p, 2)?.pose);
  assert.ok(Math.abs((poseAt(p, 2).pose?.x ?? 0) - (-400 + 20 * 8)) < 1);
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  populate(w, null, [{ username: 'alex', path: p, runId: 'r1' }]);
  const g = w.snakes.find((s) => s.kind === 'ghost');
  assert.equal(g?.name, 'u/alex');
  run(w, 2.5);
  assert.equal(g?.alive, true);
  assert.ok(Math.abs((g?.x ?? 0) - (-400 + 25 * 8)) < 25);
  run(w, 4);
  assert.equal(g?.alive, false, 'the run is over');
});

test('a ghost is out of play while its recording says it was dead, and comes back after', () => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  populate(w, null, [{ username: 'sam', path: line(6, 0, 20, 30), runId: 'r2' }]);
  const g = w.snakes.find((s) => s.kind === 'ghost');
  run(w, 1);
  assert.equal(g?.alive, true);
  run(w, 1.5);
  assert.equal(g?.alive, false, 'dead 2.0-3.0 s');
  run(w, 1.5);
  assert.equal(g?.alive, true, 'back at 3 s');
});

test('ghosts can kill you, and can be killed: they burst into orbs and stay dead', () => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  // Keep this isolated to combat/replay mechanics: a bot picking up a Phase Shield partway through would make it
  // (or the ghost) survive a hit that this test expects to be lethal.
  w.round.shieldRespawnAt = Infinity;
  // A long, big ghost lying across the arena at y = 0, moving right.
  populate(w, null, [{ username: 'big', path: line(8, 0), runId: 'r3' }]);
  const ghost = w.snakes.find((s) => s.kind === 'ghost');
  assert.ok(ghost);
  run(w, 3);
  assert.equal(ghost.alive, true);
  // A snake driving into its body dies.
  const prey = addSnake(w, 'bot', 'prey', null, 1);
  prey.x = ghost.x - 60;
  prey.y = 40;
  prey.angle = -Math.PI / 2;
  prey.aim = prey.angle;
  prey.trail = new Trail(prey.x, prey.y, prey.angle, 60);
  prey.spawnedAt = -100;
  refreshBody(prey);
  run(w, 1);
  assert.equal(prey.alive, false, 'killed by the ghost');
  const killed = drainEvents(w).find((e) => e.kind === 'death' && e.snakeId === prey.id);
  assert.ok(killed && killed.kind === 'death' && killed.killerId === ghost.id);
  // And the other way round: something kills the ghost, it drops loot and does not come back. Take the ambient bots
  // out of play first, so this is a clean 1-on-1 and no wandering bot can end up between killer and the ghost.
  for (const s of w.snakes) if (s.kind === 'bot') s.alive = false;
  const killer = addSnake(w, 'ghost', 'killer', null, 1);
  killer.x = ghost.x + 150;
  killer.y = ghost.y;
  killer.angle = Math.PI;
  killer.aim = Math.PI;
  killer.trail = new Trail(killer.x, killer.y, Math.PI, 200);
  killer.spawnedAt = -100;
  killer.mass = 900;
  refreshBody(killer);
  for (let i = 0; i < 120 && ghost.alive; i++) stepWorld(w, undefined);
  assert.equal(ghost.alive, false, 'the ghost was killed');
  assert.ok(w.orbs.some((o) => o.kind === 2), 'it burst into loot');
  run(w, 2);
  assert.equal(ghost.alive, false, 'and stays dead');
});
