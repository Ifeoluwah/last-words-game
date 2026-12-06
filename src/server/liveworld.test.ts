import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, START_MASS, lengthFor } from '../shared/snake/constants.ts';
import { LIVE, packState } from '../shared/live.ts';
import { takeSnip } from '../shared/snake/combat.ts';
import { feedLine } from '../shared/snake/feed.ts';
import { judgeDeath, noRevenge, revengeSnake } from '../shared/snake/revenge.ts';
import { addLiveSnake, findLive, killLive, liveSnakes, pushLiveState, removeAllLive, removeLive } from '../shared/snake/liveWorld.ts';
import { drainEvents, stepWorld } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { addSnake, createWorld, populate, refreshBody } from '../shared/snake/world.ts';

const run = (w: World, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepWorld(w, undefined);
};
const st = (x: number, y: number, o: Partial<{ angle: number; mass: number; alive: boolean }> = {}): string =>
  packState({ x, y, angle: o.angle ?? 0, mass: o.mass ?? 30, boosting: false, alive: o.alive ?? true });

const put = (w: World, kind: Snake['kind'], x: number, y: number, angle: number, mass = START_MASS): Snake => {
  const s = addSnake(w, kind, `s${w.snakes.length}`, null, 1);
  s.x = x;
  s.y = y;
  s.angle = angle;
  s.aim = angle;
  s.mass = mass;
  s.trail = new Trail(x, y, angle, lengthFor(mass));
  s.spawnedAt = -100;
  s.alive = true;
  refreshBody(s);
  return s;
};

test('a live snake takes a bot slot, and the bot comes back when they leave', () => {
  const w = createWorld(3);
  w.teamWar = true;
  w.mods.ambientOrbs = 0;
  populate(w, 'me');
  const before = w.snakes.filter((s) => s.alive).length;
  const live = addLiveSnake(w, { p: 2, n: 'alex', tm: 'down' });
  assert.equal(live.name, 'u/alex');
  assert.equal(live.team, 'down');
  assert.equal(w.snakes.filter((s) => s.retired).length, 1);
  assert.equal(w.snakes.filter((s) => s.alive).length, before - 1, 'not drawn until its first state arrives');
  assert.equal(addLiveSnake(w, { p: 2, n: 'alex' }), live, 'one snake per slot');
  removeLive(w, 2);
  assert.equal(findLive(w, 2), undefined);
  assert.equal(w.snakes.filter((s) => s.retired).length, 0);
  run(w, 3);
  assert.equal(w.snakes.filter((s) => s.alive).length, before, 'the bot respawned');
});

test('states are drawn a moment late and blended, so the snake glides between updates', () => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  const s = addLiveSnake(w, { p: 1, n: 'sam' });
  pushLiveState(w, s, st(0, 0));
  run(w, 0.25);
  pushLiveState(w, s, st(100, 0));
  run(w, 0.25);
  pushLiveState(w, s, st(200, 0));
  run(w, LIVE.delaySeconds + 0.1);
  assert.equal(s.alive, true);
  assert.ok(s.x > 0 && s.x < 260, `somewhere along the path: ${s.x}`);
  const x1 = s.x;
  run(w, 0.05);
  assert.ok(s.x >= x1, 'moving forward, not jumping');
  assert.ok(s.segCount > 1 && s.mass === 30, 'it has a body of the reported length');
  pushLiveState(w, s, st(200, 0, { alive: false }));
  pushLiveState(w, s, st(200, 0, { alive: false }));
  run(w, 1);
  assert.equal(s.alive, false, 'a dead state takes the snake out of play');
});

test('only the dying snake decides: you die on a live snake\'s body, but never kill one yourself', () => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  const me = put(w, 'player', -60, 0, 0, 20);
  w.playerId = me.id;
  const other = addLiveSnake(w, { p: 1, n: 'sam' });
  // Put the live snake's body across your path.
  for (let i = 0; i < 12; i++) pushLiveState(w, other, st(0, -80 + i * 10, { angle: Math.PI / 2, mass: 60 }));
  const spread = other.live;
  assert.ok(spread);
  other.alive = true;
  other.spawnedAt = -100;
  other.x = 0;
  other.y = 0;
  other.angle = Math.PI / 2;
  other.mass = 60;
  other.trail = new Trail(0, 0, Math.PI / 2, lengthFor(60));
  refreshBody(other);
  other.live = { pid: 1, buf: [], lastAt: w.round.t };
  run(w, 1);
  // (You become a ghost and may reclaim at once, so look at the death count, not at live.)
  assert.equal(me.deaths, 1, 'you ran into their body: you die, locally');
  assert.equal(other.alive, true, 'and they were not harmed by it');

  // The other way round: their head goes through your body. Your client does not kill them.
  const w2 = createWorld(3);
  w2.mods.ambientOrbs = 0;
  const me2 = put(w2, 'player', 0, 0, Math.PI / 2, 60);
  w2.playerId = me2.id;
  const head = put(w2, 'live', -100, 30, 0, 20);
  head.live = { pid: 1, buf: [], lastAt: w2.round.t };
  run(w2, 1);
  assert.equal(head.alive, true, 'only their own client can say they died');
  assert.equal(head.deaths, 0);
});

test('their death report: loot spills here, you get the kill, and the feed can name a killer we cannot see', () => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  const me = put(w, 'player', 0, 0, 0, 20);
  w.playerId = me.id;
  const s = put(w, 'live', 300, 0, 0, 40);
  s.live = { pid: 4, buf: [], lastAt: 0 };
  drainEvents(w);
  killLive(w, s, me.id);
  assert.equal(s.alive, false);
  assert.equal(me.kills, 1);
  assert.ok(w.orbs.length > 0, 'loot');
  const other = put(w, 'live', 500, 0, 0, 40);
  other.live = { pid: 5, buf: [], lastAt: 0 };
  drainEvents(w);
  killLive(w, other, null, 'Wisp');
  const e = drainEvents(w).find((x) => x.kind === 'death');
  assert.ok(e && e.kind === 'death' && e.byName === 'Wisp' && e.killerId === null);
  assert.equal(liveSnakes(w).length, 2);
  removeAllLive(w);
  assert.equal(liveSnakes(w).length, 0);
});

test('a tail snip reported by a live biter costs you 15% once, and your new tail is safe', () => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  const me = put(w, 'player', 0, 0, 0, 60);
  w.playerId = me.id;
  const biter = put(w, 'live', 100, 0, 0, 30);
  biter.live = { pid: 2, buf: [], lastAt: 0 };
  drainEvents(w);
  takeSnip(w, me, biter);
  assert.ok(Math.abs(me.mass - 51) < 0.01);
  assert.ok(me.boostBlockedUntil > w.round.t);
  takeSnip(w, me, biter);
  assert.ok(Math.abs(me.mass - 51) < 0.01, 'the second report is ignored while the tail is immune');
  assert.equal(drainEvents(w).filter((e) => e.kind === 'snip').length, 1);
});
test('the kill feed names live players and the killers only their screen could see', () => {
  const w = createWorld(3);
  w.teamWar = true;
  w.mods.ambientOrbs = 0;
  const me = put(w, 'player', 0, 0, 0, 20);
  w.playerId = me.id;
  me.name = 'u/alice';
  const a = addLiveSnake(w, { p: 1, n: 'Alex', tm: 'up' });
  const b = addLiveSnake(w, { p: 2, n: 'Sam', tm: 'down' });
  const rival = feedLine(w, { kind: 'snip', snakeId: a.id, victimId: b.id, x: 0, y: 0, amount: 3 });
  assert.equal(rival?.text, "u/Alex snipped u/Sam's tail!");
  assert.deepEqual(rival?.parts.map((p) => p.mark), ['up', null, 'down', null], 'team marks are data, not emoji');
  assert.equal(rival?.rivals, true, 'cross-team: drawn in team colours');
  assert.deepEqual(rival?.parts.map((p) => p.team), ['up', null, 'down', null]);
  const unseen = feedLine(w, { kind: 'death', snakeId: b.id, killerId: null, cause: 'body', x: 0, y: 0, mass: 20, byName: 'Wisp' });
  assert.equal(unseen?.text, 'Wisp ate u/Sam');
  assert.equal(unseen?.major, true);
});

test('revenge: a live player who kills you becomes your target, and killing them pays; bounty and revenge never stack', () => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  const me = put(w, 'player', 0, 0, 0, 20);
  w.playerId = me.id;
  const live = addLiveSnake(w, { p: 3, n: 'Alex' });
  live.alive = true;
  const ghost = put(w, 'ghost', 500, 0, 0, 30);
  ghost.replay = { path: new Int16Array(6), slain: false, runId: 'r9', bounty: true };
  const r = noRevenge();
  assert.deepEqual(judgeDeath(w, r, me.id, live.id), { kind: 'new-target', killer: live });
  assert.equal(revengeSnake(w, r), live);
  assert.equal(judgeDeath(w, r, ghost.id, me.id).kind, 'bounty', 'a bounty ghost that is not your revenge target');
  // The live player leaves and comes back as a new snake object: the slot still marks them.
  removeLive(w, 3);
  const back = addLiveSnake(w, { p: 3, n: 'Alex' });
  back.alive = true;
  assert.equal(revengeSnake(w, r), back);
  assert.deepEqual(judgeDeath(w, r, back.id, me.id), { kind: 'revenge', victim: back });
  assert.equal(revengeSnake(w, r), undefined, 'one revenge each');
  // A ghost that is both your killer and a bounty target pays as revenge only.
  assert.equal(judgeDeath(w, r, me.id, ghost.id).kind, 'new-target');
  assert.equal(judgeDeath(w, r, ghost.id, me.id).kind, 'revenge');
  assert.equal(judgeDeath(w, r, ghost.id, me.id).kind, 'bounty', 'afterwards it is only a bounty again');
});test('outside Team War, live players and ghosts carry no team badge', () => {
  const w = createWorld(3);
  w.mods.ambientOrbs = 0;
  populate(w, 'me');
  assert.equal(addLiveSnake(w, { p: 2, n: 'alex', tm: 'down' }).team, undefined);
});
