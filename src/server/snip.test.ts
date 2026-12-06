import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, START_MASS, lengthFor } from '../shared/snake/constants.ts';
import { stepWorld, drainEvents } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import { roundScore, standing } from '../shared/snake/score.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addSnake, createWorld, refreshBody } from '../shared/snake/world.ts';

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
  for (let i = 0; i < Math.round(seconds / DT); i++) stepWorld(w, undefined);
};
/** A victim heading down, and a biter lunging in from behind its tail tip. */
const setup = (): { w: World; victim: Snake; biter: Snake } => {
  const w = createWorld(7);
  w.mods.ambientOrbs = 0;
  // Keep this isolated to snip mechanics: with a static biter sitting right at the tail, a firefly caught along the
  // way would grow the victim's tail back into range and trigger an unrelated extra snip.
  w.fireflyRespawnAt = Infinity;
  const victim = put(w, 0, 0, Math.PI / 2, 60);
  const k = victim.segCount - 1;
  const biter = put(w, victim.segs[k * 2] ?? 0, (victim.segs[k * 2 + 1] ?? 0) - 40, Math.PI / 2, 30);
  biter.lungeT = 0.25;
  return { w, victim, biter };
};

test('biting the tail snips it: 15% of the victim moves to the biter, nobody dies', () => {
  const { w, victim, biter } = setup();
  run(w, 0.4);
  const snip = drainEvents(w).find((e) => e.kind === 'snip');
  assert.ok(snip, 'a snip happened');
  assert.equal(victim.alive && biter.alive, true);
  assert.ok(Math.abs(victim.mass - 51) < 0.2, `victim ${victim.mass}`);
  assert.ok(Math.abs(biter.mass - 39) < 0.2, `biter ${biter.mass}`);
  assert.equal(biter.snips, 1);
  assert.equal(roundScore(biter.peak, biter.kills, biter.snips) - roundScore(biter.peak, biter.kills, 0), 5, 'snips score');
});

test('one bite is one snip, and the victim cannot boost for 1.5 s', () => {
  const { w, victim, biter } = setup();
  victim.mass = 60;
  victim.wantBoost = true;
  run(w, 1);
  assert.equal(biter.snips, 1, 'the cut tail is safe for a moment');
  assert.equal(victim.boosting, false, 'boost blocked');
  run(w, TUNING.snip.boostBlockSeconds + 0.2);
  assert.equal(victim.boosting, true, 'boost is back');
});

test('the body, not the tail, still kills', () => {
  const w = createWorld(7);
  w.mods.ambientOrbs = 0;
  const victim = put(w, 0, 0, Math.PI / 2, 60);
  const mid = Math.floor(victim.segCount / 2);
  const biter = put(w, (victim.segs[mid * 2] ?? 0) - 80, victim.segs[mid * 2 + 1] ?? 0, 0, 30);
  biter.lungeT = 0.25;
  run(w, 0.6);
  assert.equal(biter.alive, false);
  assert.equal(victim.snips + biter.snips, 0);
});

test('a snip never takes a snake below its floor', () => {
  const { w, victim } = setup();
  victim.mass = TUNING.snip.minMass + 0.2;
  run(w, 0.4);
  assert.ok(victim.mass >= TUNING.snip.minMass - 0.001);
});


test('rank is your place by round score among all snakes', () => {
  const w = createWorld(7);
  const a = put(w, 0, 0, 0, 20);
  const b = put(w, 100, 0, 0, 40);
  const c = put(w, 200, 0, 0, 30);
  assert.deepEqual(standing(w.snakes, a), { rank: 3, of: 3 });
  assert.deepEqual(standing(w.snakes, b), { rank: 1, of: 3 });
  c.snips = 3;
  assert.equal(standing(w.snakes, c).rank, 1, 'snips count toward the score');
});

