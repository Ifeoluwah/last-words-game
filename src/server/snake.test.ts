import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOT_RESPAWN_SECONDS,
  ARENA_R,
  BASE_SPEED,
  BOOST_MUL,
  DT,
  LUNGE_COOLDOWN,
  LUNGE_MUL,
  ROUND_SECONDS,
  SEG_SPACING,
  START_MASS,
  TURN_RATE,
  WALL_MIN_FRACTION,
  lengthFor,
} from '../shared/snake/constants.ts';
import { stepWorld, drainEvents } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import { ORB } from '../shared/snake/types.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addOrb, addSnake, createWorld, populate, refreshBody } from '../shared/snake/world.ts';

/** An empty arena: no bots, no ambient orbs. */
const empty = (): World => {
  const w = createWorld(7);
  w.mods.ambientOrbs = 0;
  return w;
};

/** Add a snake at a spot, past its spawn protection. */
const put = (w: World, x: number, y: number, angle: number, mass = START_MASS, kind: Snake['kind'] = 'ghost'): Snake => {
  const s = addSnake(w, kind, `s${w.snakes.length}`, null, 1);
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

const run = (w: World, seconds: number, input?: Parameters<typeof stepWorld>[1]): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepWorld(w, input);
};

test('the trail yields evenly spaced body points behind the head', () => {
  const t = new Trail(0, 0, 0, 200);
  for (let i = 1; i <= 60; i++) t.push(i * 3, 0);
  t.trim(100);
  const out = new Float32Array(30);
  t.sample(180, 0, SEG_SPACING, 12, out);
  for (let i = 1; i < 12; i++) assert.ok(Math.abs((out[(i - 1) * 2] ?? 0) - (out[i * 2] ?? 0) - SEG_SPACING) < 0.01);
  assert.ok(t.length < 110, 'old points are dropped');
});

test('a round is reproducible from its seed', () => {
  const make = (): World => {
    const w = createWorld(42);
    populate(w, null);
    run(w, 10);
    return w;
  };
  const a = make();
  const b = make();
  assert.deepEqual(a.snakes.map((s) => [s.x, s.y, s.mass]), b.snakes.map((s) => [s.x, s.y, s.mass]));
});

test('the arena fills to 16 snakes: a human plus 15 bots in a 7/5/3 mix', () => {
  const w = createWorld(3);
  populate(w, 'tester');
  assert.equal(w.snakes.length, 16);
  assert.equal(w.snakes.filter((s) => s.kind === 'player').length, 1);
  const count = (p: string) => w.snakes.filter((s) => s.personality === p).length;
  assert.deepEqual([count('scavenger'), count('ambusher'), count('hunter')], [7, 5, 3]);
});

test('turning is rate-limited: no instant 180s', () => {
  const w = empty();
  const p = put(w, 0, 0, 0, START_MASS, 'player');
  w.playerId = p.id;
  run(w, 0.5, { aim: Math.PI, boost: false, lunge: false });
  assert.ok(Math.abs(p.angle) <= TURN_RATE * 0.5 + 0.02, `turned ${p.angle}`);
  assert.ok(Math.abs(p.angle) > TURN_RATE * 0.5 - 0.1, 'and it does turn at the full rate');
});

test('boost: 1.7x speed, drains mass, drops orbs, and is not allowed at the starting length', () => {
  const w = empty();
  const p = put(w, -500, 0, 0, 40, 'player');
  w.playerId = p.id;
  run(w, 1, { boost: true, lunge: false });
  assert.ok(Math.abs(p.x - (-500 + BASE_SPEED * BOOST_MUL)) < 4, `moved to ${p.x}`);
  assert.ok(Math.abs(p.mass - 38) < 0.1, `mass ${p.mass}`);
  run(w, 1, { boost: true, lunge: false });
  assert.ok(w.orbs.filter((o) => o.kind === ORB.AMBIENT).length >= 3, 'drained mass drops as ordinary orbs');

  const small = put(empty(), -500, 0, 0, START_MASS, 'player');
  const w2 = empty();
  const q = put(w2, -500, 0, 0, START_MASS, 'player');
  w2.playerId = q.id;
  run(w2, 1, { boost: true, lunge: false });
  assert.ok(Math.abs(q.x - (-500 + BASE_SPEED)) < 3, 'no boost at the starting length');
  assert.equal(q.mass, START_MASS);
  assert.ok(small);
});

test('lunge: 2.8x burst for 0.25 s, costs 5 mass, then a 3.5 s cooldown', () => {
  const w = empty();
  const p = put(w, -500, 0, 0, 30, 'player');
  w.playerId = p.id;
  stepWorld(w, { boost: false, lunge: true });
  assert.equal(Math.round(p.mass), 25);
  const x0 = p.x;
  run(w, 0.2, { boost: false, lunge: false });
  assert.ok((p.x - x0) / 0.2 > BASE_SPEED * LUNGE_MUL * 0.9, 'fast while lunging');
  run(w, 0.2, { boost: false, lunge: false });
  const x1 = p.x;
  run(w, 0.1, { boost: false, lunge: false });
  assert.ok(Math.abs((p.x - x1) / 0.1 - BASE_SPEED) < 8, 'back to normal speed');
  stepWorld(w, { boost: false, lunge: true });
  assert.equal(Math.round(p.mass), 25, 'second lunge is blocked by the cooldown');
  run(w, LUNGE_COOLDOWN, { boost: false, lunge: false });
  stepWorld(w, { boost: false, lunge: true });
  assert.equal(Math.round(p.mass), 20, 'lunge works again after the cooldown');
});

test('head hits body: the head dies, the body owner scores, and ~75% of the mass spills as loot', () => {
  const w = empty();
  const wall = put(w, 0, 0, Math.PI / 2, 60); // vertical body through the origin, head pointing down
  const hitter = put(w, -120, 20, 0, 20); // heading right into the wall of body
  void wall;
  run(w, 1.2);
  assert.equal(hitter.alive, false);
  assert.equal(wall.kills, 1);
  const loot = w.orbs.filter((o) => o.kind === ORB.LOOT).reduce((n, o) => n + o.v, 0);
  assert.ok(Math.abs(loot - 20 * 0.75) < 0.5, `loot ${loot}`);
  const death = drainEvents(w).find((e) => e.kind === 'death');
  assert.equal(death?.kind === 'death' && death.cause, 'body');
});

test('head to head: a snake 20% heavier wins; otherwise both die', () => {
  const heavy = empty();
  const a = put(heavy, -40, 0, 0, 60);
  const b = put(heavy, 40, 0, Math.PI, 40);
  run(heavy, 0.3);
  assert.equal(a.alive, true);
  assert.equal(b.alive, false);

  const even = empty();
  const c = put(even, -40, 0, 0, 50);
  const d = put(even, 40, 0, Math.PI, 50);
  run(even, 0.3);
  assert.equal(c.alive || d.alive, false);
});

test('new snakes are protected for a moment; the wall kills; a dead bot comes back', () => {
  const w = empty();
  const s = addSnake(w, 'bot', 'newbie', null, 1);
  s.x = ARENA_R + 50;
  s.y = 0;
  stepWorld(w);
  assert.equal(s.alive, true, 'spawn protection');
  // Its centre crosses the wall line on this step (see TUNING.collision.wallEdge).
  const t = put(w, ARENA_R - 1, 0, 0, START_MASS, 'bot');
  stepWorld(w);
  assert.equal(t.alive, false, 'the wall kills');
  run(w, BOT_RESPAWN_SECONDS - 0.5);
  assert.equal(t.alive, false, 'a dead bot stays out for a while, so fresh bots are not an endless supply of easy kills');
  run(w, 1);
  assert.equal(t.alive, true, 'bots respawn after the wait');
});

test('hot zone: orbs are worth double inside, normal outside', () => {
  const w = empty();
  w.round.hot = { x: 0, y: 0, r: 100, endsAt: 999 };
  const inside = put(w, 0, 0, 0, 20);
  addOrb(w, 4, 0, 1, ORB.AMBIENT);
  stepWorld(w);
  assert.ok(Math.abs(inside.mass - 22) < 0.001, `mass ${inside.mass}`);
  const out = empty();
  const o = put(out, 500, 0, 0, 20);
  addOrb(out, 504, 0, 1, ORB.AMBIENT);
  stepWorld(out);
  assert.ok(Math.abs(o.mass - 21) < 0.001);
});

test('a round runs 3 minutes: hot zones appear, then the wall shrinks, then it ends', () => {
  const w = createWorld(11);
  populate(w, null);
  let sawHot = 0;
  let wasOn = false;
  let wallAt150 = ARENA_R;
  while (!w.round.over) {
    stepWorld(w);
    if (w.round.hot && !wasOn) sawHot++;
    wasOn = w.round.hot !== null;
    if (Math.abs(w.round.t - 157.5) < DT / 2) wallAt150 = w.round.wallR;
  }
  assert.equal(sawHot, 3, 'three hot zones');
  assert.ok(Math.abs(w.round.t - ROUND_SECONDS) < 0.05);
  // Halfway through Sudden Death the wall is halfway between full size and its floor.
  const mid = ARENA_R * (1 + WALL_MIN_FRACTION) / 2;
  assert.ok(Math.abs(wallAt150 - mid) < 5, `wall mid shrink ${wallAt150}, expected about ${mid}`);
  assert.ok(Math.abs(w.round.wallR - ARENA_R * WALL_MIN_FRACTION) < 1, `wall ends at its floor: ${w.round.wallR}`);
});

test('bots keep the arena populated and meet each other quickly', () => {
  const w = createWorld(5);
  populate(w, 'tester');
  let minAlive = 16;
  for (let i = 0; i < 60 * 60; i++) {
    stepWorld(w);
    if (w.round.t > 4) minAlive = Math.min(minAlive, w.snakes.filter((s) => s.alive || s.kind === 'bot').length);
  }
  assert.equal(minAlive >= 15, true);
  assert.ok(w.snakes.filter((s) => s.kind === 'bot').reduce((n, s) => n + s.deaths, 0) > 0, 'bots do die and respawn');
});

test('ordinary orbs curve toward a close head, and leave far orbs alone', () => {
  const w = empty();
  w.mods.speed = 0; // keep the head still so only the orbs move
  const s = put(w, 0, 0, 0, 20);
  addOrb(w, 30, 30, 1, ORB.AMBIENT); // about 42 away: outside eating reach, inside magnet range
  addOrb(w, 300, 0, 1, ORB.AMBIENT); // far
  const near = w.orbs[0];
  const far = w.orbs[1];
  const d0 = Math.hypot(30, 30);
  stepWorld(w);
  assert.ok(near && Math.hypot(near.x, near.y) < d0, 'the near orb moved closer');
  assert.ok(near && near.x < 30 && near.y < 30, 'and it moved toward the head');
  assert.equal(far?.x, 300);
  run(w, 2);
  assert.ok(s.mass > 20.9, 'the near orb was pulled in and eaten');
  assert.equal(w.orbs.length, 1);
});

test('closer heads pull orbs harder', () => {
  const pullAt = (dist: number): number => {
    const w = empty();
    w.mods.speed = 0;
    put(w, 0, 0, 0, 20);
    addOrb(w, dist, 0, 1, ORB.AMBIENT);
    stepWorld(w);
    return dist - (w.orbs[0]?.x ?? dist);
  };
  assert.ok(pullAt(22) > pullAt(42), 'a closer orb moves more per tick');
  assert.equal(pullAt(120), 0);
  assert.ok(pullAt(42) > 0, 'but an orb inside the range does move');
});

test('forgiving collisions: a graze is a near miss, a real overlap still kills', () => {
  const passBy = (lateral: number): boolean => {
    const w = empty();
    put(w, 0, 0, Math.PI / 2, 60); // a long body heading down
    const hitter = put(w, lateral, -60, Math.PI / 2, START_MASS); // runs alongside it at the same speed
    run(w, 1.5);
    return hitter.alive;
  };
  assert.equal(passBy(18), true, 'brushing the edge of the drawn body is safe');
  assert.equal(passBy(12), false, 'overlapping it is not');
});

import { TUNING } from '../shared/snake/tuning.ts';

test('spawn protection lasts 2 seconds: a protected snake survives hits and its body is harmless', () => {
  assert.equal(TUNING.spawn.protectSeconds, 2);
  const crossing = (hitterProtected: boolean, bodyProtected: boolean): boolean => {
    const w = empty();
    const body = put(w, 0, 0, Math.PI / 2, 60);
    const hitter = put(w, -120, 20, 0, 20);
    if (bodyProtected) body.spawnedAt = 0;
    if (hitterProtected) hitter.spawnedAt = 0;
    run(w, 1.2);
    return hitter.alive;
  };
  assert.equal(crossing(false, false), false, 'unprotected: the hit kills');
  assert.equal(crossing(true, false), true, 'a protected snake survives running into a body');
  assert.equal(crossing(false, true), true, 'and nobody dies on a protected snake');

  const w = empty();
  const edge = put(w, ARENA_R - 5, 0, 0, START_MASS);
  edge.spawnedAt = 0;
  run(w, 1.9);
  assert.equal(edge.alive, true, 'still protected at 1.9 s');
  run(w, 0.4);
  assert.equal(edge.alive, false, 'protection is over by 2.3 s');
});

import { aggression, think } from '../shared/snake/bots.ts';
import { angleDiff } from '../shared/snake/geom.ts';

test('bot ramp: no hunting for 30 s after you spawn, then it builds to full over 20 s', () => {
  const w = empty();
  const p = put(w, 0, 0, 0, 40, 'player');
  w.playerId = p.id;
  p.spawnedAt = 5;
  const at = (t: number): number => {
    w.round.t = t;
    return aggression(w);
  };
  assert.equal(at(6), 0);
  assert.equal(at(34.9), 0);
  assert.ok(Math.abs(at(45) - 0.5) < 1e-9);
  assert.equal(at(55), 1);
  assert.equal(at(80), 1);

  // A tail-hunter 300 away, facing away from you, sets its aim every think. How often does it aim at you?
  const huntRate = (t: number): number => {
    w.round.t = t;
    const bot = put(w, 300, 0, 0, 20, 'bot');
    bot.personality = 'hunter';
    bot.skill = 1;
    let aimed = 0;
    for (let i = 0; i < 300; i++) {
      bot.x = 300;
      bot.y = 0;
      bot.angle = 0;
      think(w, bot);
      if (Math.abs(angleDiff(bot.aim, Math.PI)) < 0.6) aimed++;
    }
    w.snakes.pop();
    return aimed / 300;
  };
  assert.equal(huntRate(20), 0, 'during the grace period the hunter ignores you');
  assert.ok(huntRate(45) > 0.2 && huntRate(45) < 0.8, 'halfway through the ramp it sometimes does');
  assert.ok(huntRate(60) > 0.9, 'after the ramp it hunts you');
  w.playerId = null;
  assert.equal(aggression(w), 1, 'with no human, bots hunt each other as usual');
});

import { killSnake } from '../shared/snake/combat.ts';
import { respawnPlayer } from '../shared/snake/step.ts';
import { roundScore } from '../shared/snake/score.ts';

test('score is your best moment: dying and coming back never erases peak length or kills', () => {
  const w = empty();
  const me = put(w, 0, 0, 0, 60, 'player');
  w.playerId = me.id;
  me.peak = 80;
  me.kills = 3;
  const before = roundScore(me.peak, me.kills, me.snips);
  killSnake(w, me, null, 'wall');
  assert.equal(me.alive, false);
  assert.equal(roundScore(me.peak, me.kills, me.snips), before, 'still counts while dead');
  w.ghost = null; // the reclaim failed
  respawnPlayer(w);
  assert.equal(me.alive, true);
  assert.equal(me.mass, START_MASS, 'length starts over');
  assert.equal(me.peak, 80, 'but the best length stays');
  assert.equal(me.kills, 3);
  assert.equal(roundScore(me.peak, me.kills, me.snips), before);
});

test('death turns you into a ghost holding your own death orbs, and 40% of them brings you back', () => {
  const w = empty();
  const me = put(w, 0, 0, 0, 60, 'player'); // heading right, body trailing off to the left
  w.playerId = me.id;
  killSnake(w, me, null, 'wall');
  const g = w.ghost;
  assert.ok(g, 'a ghost appears at once');
  assert.equal(g?.left, TUNING.reclaim.seconds);
  const owned = w.orbs.filter((o) => o.owner === me.id);
  assert.ok(owned.length > 4 && owned.every((o) => o.kind === ORB.LOOT));
  assert.ok(Math.abs((g?.total ?? 0) - 45) < 0.01, 'about 75% of the mass');
  assert.ok(Math.abs((g?.need ?? 0) - 18) < 0.01, 'and you need 40% of that');
  drainEvents(w);

  // The ghost is fast and steerable: swing back through the body.
  const x0 = g?.x ?? 0;
  stepWorld(w, { aim: Math.PI, boost: false, lunge: false });
  assert.ok(Math.abs((w.ghost?.x ?? 0) - x0) < 6);
  let revived = false;
  for (let i = 0; i < 4 * 60 && w.ghost; i++) {
    stepWorld(w, { aim: Math.PI, boost: false, lunge: false });
    revived = drainEvents(w).some((e) => e.kind === 'revive');
    if (revived) break;
  }
  assert.equal(revived, true, 'collecting enough revives you');
  assert.equal(w.ghost, null);
  assert.equal(me.alive, true);
  assert.ok(Math.abs(me.mass - 30) < 0.01, 'back at 50% of the length you died with');
  assert.equal(w.round.t - me.spawnedAt < 0.05, true, 'with spawn protection');
  assert.equal(w.orbs.some((o) => o.owner !== undefined), false, 'leftover orbs become ordinary loot');
});

/** Put a dead player's orbs far from where they died, so the ghost has to travel to reclaim them. */
const exileOrbs = (w: World): void => {
  for (const o of w.orbs) {
    if (o.owner !== undefined) {
      o.x = 700;
      o.y = 700;
    }
  }
};

test('the ghost is faster than a snake and cannot be hurt', () => {
  const w = empty();
  const me = put(w, 0, 0, 0, 30, 'player');
  w.playerId = me.id;
  put(w, 100, -50, Math.PI / 2, 80); // a big body straight across the ghost's path
  killSnake(w, me, null, 'wall');
  exileOrbs(w);
  const gx = w.ghost?.x ?? 0;
  run(w, 0.3, { boost: false, lunge: false });
  const moved = (w.ghost?.x ?? 0) - gx;
  assert.ok(moved > BASE_SPEED * 1.3 * 0.3, `ghost moved `);
  assert.ok(w.ghost, 'still a ghost after crossing a body');
});

test('reclaim fails on the clock or early when the orbs are gone, and you cannot respawn mid-reclaim', () => {
  const timeout = empty();
  const a = put(timeout, 0, 0, 0, 60, 'player');
  timeout.playerId = a.id;
  killSnake(timeout, a, null, 'wall');
  exileOrbs(timeout);
  drainEvents(timeout);
  respawnPlayer(timeout);
  assert.equal(a.alive, false, 'no respawn while the ghost is reclaiming');
  run(timeout, TUNING.reclaim.seconds + 0.2, { aim: 0, boost: false, lunge: false });
  assert.equal(timeout.ghost, null);
  assert.equal(drainEvents(timeout).some((e) => e.kind === 'reclaim-failed'), true);
  respawnPlayer(timeout);
  assert.equal(a.alive, true, 'after failing you can respawn');

  const eaten = empty();
  const b = put(eaten, 0, 0, 0, 60, 'player');
  eaten.playerId = b.id;
  killSnake(eaten, b, null, 'wall');
  drainEvents(eaten);
  eaten.orbs = eaten.orbs.filter((o) => o.owner === undefined); // the bots ate them all
  stepWorld(eaten);
  assert.equal(eaten.ghost, null, 'it fails at once when it cannot be won');
  assert.equal(drainEvents(eaten).some((e) => e.kind === 'reclaim-failed'), true);
});

test('a comeback respawn is far from big snakes', () => {
  let nearest = Infinity;
  for (let seed = 1; seed <= 30; seed++) {
    const w = createWorld(seed);
    w.mods.ambientOrbs = 0;
    const big = put(w, 0, 0, 0, 300);
    const me = put(w, 500, 500, 0, 20, 'player');
    w.playerId = me.id;
    me.alive = false;
    respawnPlayer(w);
    assert.equal(me.alive, true);
    nearest = Math.min(nearest, Math.hypot(me.x - big.x, me.y - big.y));
  }
  assert.ok(nearest > 450, `closest comeback spawn was ${nearest} from the big snake`);
});
