import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fogRise, fogSpeed, fogTop } from '../shared/sim/fog.ts';
import { spawnState, step } from '../shared/sim/step.ts';
import { DASH_COOLDOWN, DASH_FRAMES, FX, JUMP_V, RUN_SPEED, WALL_JUMP_V, WALL_SLIDE_SPEED } from '../shared/sim/types.ts';
import type { PlayerState, SimInput, SimOptions } from '../shared/sim/types.ts';
import type { LevelConfig } from '../shared/types.ts';

const OPTS: SimOptions = { modifier: null, gateOpen: true };
const NONE: SimInput = { left: false, right: false, jump: false, dash: false };

const level = (extra: Partial<LevelConfig> = {}): LevelConfig => ({
  id: 't',
  name: 't',
  width: 540,
  height: 2000,
  tileSize: 16,
  spawn: { x: 270, y: 1500 },
  goal: { x: 0, y: 0, w: 4, h: 4 },
  platforms: [{ x: 0, y: 1500, w: 540, h: 40 }],
  spikes: [],
  fakeSpikes: [],
  movingPlatforms: [],
  fakeDoors: [],
  ...extra,
});

/** Run `frames` ticks, asking `input(frame)` for the controls each tick. Returns every state's fx flags too. */
const run = (lv: LevelConfig, s: PlayerState, frames: number, input: (f: number) => Partial<SimInput>): number => {
  let flags = 0;
  for (let f = 0; f < frames; f++) {
    step(lv, s, { ...NONE, ...input(f) }, OPTS);
    flags |= s.fx;
  }
  return flags;
};

const settled = (lv: LevelConfig): PlayerState => {
  const s = spawnState(lv);
  run(lv, s, 10, () => ({}));
  assert.ok(s.onGround, 'player should be standing');
  return s;
};

test('turning and running are instant (snappy)', () => {
  const lv = level();
  const s = settled(lv);
  step(lv, s, { ...NONE, right: true }, OPTS);
  assert.equal(s.vx, RUN_SPEED);
  step(lv, s, { ...NONE, left: true }, OPTS);
  assert.equal(s.vx, -RUN_SPEED);
});

test('a held jump rises about 100 px, a tap rises much less', () => {
  const lv = level();
  const rise = (hold: number): number => {
    const s = settled(lv);
    const floor = s.y;
    let top = floor;
    for (let f = 0; f < 60; f++) {
      step(lv, s, { ...NONE, jump: f < hold }, OPTS);
      top = Math.min(top, s.y);
    }
    return floor - top;
  };
  const full = rise(40);
  const tap = rise(3);
  assert.ok(full > 95 && full < 115, `full jump ${full}`);
  assert.ok(tap < full * 0.6, `tap ${tap} vs full ${full}`);
});

test('falling is faster than rising', () => {
  const lv = level();
  const s = settled(lv);
  let up = 0;
  let down = 0;
  for (let f = 0; f < 80; f++) {
    step(lv, s, { ...NONE, jump: f < 40 }, OPTS);
    if (s.vy < 0) up++;
    else if (!s.onGround) down++;
  }
  assert.ok(down < up, `${down} frames falling vs ${up} rising`);
});

test('double jump works once, a third press does nothing', () => {
  const lv = level();
  const s = settled(lv);
  assert.ok(run(lv, s, 6, () => ({ jump: true })) & FX.JUMP, 'ground jump');
  run(lv, s, 6, () => ({}));
  assert.ok(run(lv, s, 3, () => ({ jump: true })) & FX.DOUBLE, 'double jump fires in the air');
  run(lv, s, 4, () => ({}));
  const third = run(lv, s, 3, () => ({ jump: true }));
  assert.equal(third & (FX.DOUBLE | FX.JUMP), 0, 'no third jump in the air');
  run(lv, s, 120, () => ({}));
  assert.ok(s.onGround);
  assert.equal(s.airJumps, 1, 'landing refills the double jump');
});

test('coyote time: a jump just after walking off an edge still counts as a ground jump', () => {
  const lv = level({ platforms: [{ x: 0, y: 1500, w: 300, h: 40 }] });
  const edge = (late: number): number => {
    const s = settled(lv);
    s.x = 290;
    let flags = 0;
    for (let f = 0; f < 40; f++) {
      step(lv, s, { ...NONE, right: f < 40, jump: f === late }, OPTS);
      flags |= s.fx;
    }
    return flags;
  };
  // Walking right at 200 px/s from x=290 leaves the edge within a couple of frames.
  let leftAt = -1;
  const probe = settled(lv);
  probe.x = 290;
  for (let f = 0; f < 20; f++) {
    step(lv, probe, { ...NONE, right: true }, OPTS);
    if (!probe.onGround && leftAt < 0) leftAt = f;
  }
  assert.ok(leftAt >= 0);
  assert.ok(edge(leftAt + 3) & FX.JUMP, 'jump 3 frames after the edge is a normal jump');
  assert.ok(edge(leftAt + 14) & FX.DOUBLE, 'a late jump spends the double jump instead');
});

test('jump buffering: pressing slightly before landing jumps on landing', () => {
  const lv = level();
  const s = settled(lv);
  s.y -= 40;
  s.onGround = false;
  let jumped = false;
  for (let f = 0; f < 40 && !jumped; f++) {
    const feet = s.y + 16;
    // Press jump while still ~2 frames above the floor.
    const press = feet > 1500 - 30 && feet < 1500;
    step(lv, s, { ...NONE, jump: press }, OPTS);
    if (s.fx & FX.JUMP) jumped = true;
  }
  assert.ok(jumped, 'buffered jump fires on landing');
});

test('dash: fast, flat, and gated by a cooldown', () => {
  const lv = level();
  const s = settled(lv);
  const x0 = s.x;
  step(lv, s, { ...NONE, dash: true }, OPTS);
  assert.ok(s.fx & FX.DASH);
  for (let f = 1; f < DASH_FRAMES; f++) step(lv, s, { ...NONE }, OPTS);
  assert.ok(s.x - x0 > 70, `dashed ${s.x - x0}px`);
  assert.equal(s.vy >= 0 && s.vy < 100, true);
  // Releasing and pressing again inside the cooldown does nothing.
  step(lv, s, { ...NONE }, OPTS);
  step(lv, s, { ...NONE, dash: true }, OPTS);
  assert.equal(s.fx & FX.DASH, 0, 'cooldown blocks a second dash');
  for (let f = 0; f < DASH_COOLDOWN; f++) step(lv, s, { ...NONE }, OPTS);
  step(lv, s, { ...NONE, dash: true }, OPTS);
  assert.ok(s.fx & FX.DASH, 'dash is back after the cooldown');
});

test('dash works in the air and holds height', () => {
  const lv = level();
  const s = settled(lv);
  run(lv, s, 12, (f) => ({ jump: f < 12 }));
  const y0 = s.y;
  step(lv, s, { ...NONE, jump: true, dash: true, left: true }, OPTS);
  assert.ok(s.fx & FX.DASH);
  assert.ok(s.dashDir === -1 || s.facing === -1);
  run(lv, s, 5, () => ({ jump: true }));
  assert.ok(Math.abs(s.y - y0) < 6, 'no gravity during a dash');
});

test('wall slide caps the fall, wall jump kicks away and refills the double jump', () => {
  const lv = level();
  const s = spawnState(lv);
  s.x = 0;
  s.y = 1000;
  s.airJumps = 0;
  run(lv, s, 40, () => ({ left: true }));
  assert.equal(s.wall, -1);
  assert.ok(s.vy <= WALL_SLIDE_SPEED + 1, `slide speed ${s.vy}`);
  step(lv, s, { ...NONE, left: true, jump: true }, OPTS);
  assert.ok(s.fx & FX.WALL_JUMP);
  assert.equal(s.vy < 0 && s.vy >= WALL_JUMP_V, true);
  assert.ok(s.vx > 0, 'kicked away from the left wall');
  assert.equal(s.airJumps, 1);
});

test('falling against a wall without pushing into it does not slide', () => {
  const lv = level();
  const s = spawnState(lv);
  s.x = 0;
  s.y = 1000;
  run(lv, s, 30, () => ({}));
  assert.ok(s.vy > WALL_SLIDE_SPEED * 2);
});

test('fog rises slowly, then faster, then at a cap', () => {
  const fog = { startY: 3000, delay: 4, speed: 14, accel: 0.6, maxSpeed: 95 };
  assert.equal(fogRise(fog, 0), 0);
  assert.equal(fogRise(fog, 4 * 60), 0);
  assert.ok(fogSpeed(fog, 6 * 60) < fogSpeed(fog, 40 * 60));
  assert.equal(fogSpeed(fog, 600 * 60), 95);
  let prev = fogTop(fog, 0);
  for (let t = 60; t <= 300 * 60; t += 60) {
    const y = fogTop(fog, t);
    assert.ok(y <= prev, 'fog never goes back down');
    prev = y;
  }
  const late = fogRise(fog, 300 * 60) - fogRise(fog, 299 * 60);
  assert.ok(Math.abs(late - 95) < 0.5, `capped speed ${late}`);
});

test('standing still gets you caught by the fog', () => {
  const lv = level({ fog: { startY: 1700, delay: 2, speed: 20, accel: 1, maxSpeed: 90 } });
  const s = spawnState(lv);
  run(lv, s, 60 * 60, () => ({}));
  assert.equal(s.dead, 'fog');
  assert.ok(s.tick < 60 * 40, `died at ${s.tick / 60}s`);
});

test('a jump uses the tuned constants', () => {
  assert.equal(JUMP_V, -650);
});
