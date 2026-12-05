import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/levels/index.ts';
import { fogRise } from '../shared/sim/fog.ts';
import { spawnState, step } from '../shared/sim/step.ts';
import { JUMP_V, GRAVITY_UP, DOUBLE_JUMP_V, PLAYER_H, RUN_SPEED } from '../shared/sim/types.ts';
import type { Rect } from '../shared/types.ts';

/** Conservative reach from the movement constants: single jump + double jump, minus a safety margin. */
const MAX_RISE = (JUMP_V ** 2 / (2 * GRAVITY_UP) + DOUBLE_JUMP_V ** 2 / (2 * GRAVITY_UP)) * 0.9;
const MAX_GAP = RUN_SPEED * 0.75;

const reachable = (from: Rect, to: Rect): boolean => {
  const gapX = Math.max(0, Math.max(from.x, to.x) - Math.min(from.x + from.w, to.x + to.w));
  const rise = from.y - to.y;
  if (to.h > 100 && rise > 0 && gapX < 200) return true; // a wall you can climb by wall-jumping
  return rise <= MAX_RISE && gapX <= (rise > 0 ? MAX_GAP * 0.6 : MAX_GAP * 1.4);
};

for (const level of LEVELS) {
  test(`${level.id}: every platform can be reached from the spawn`, () => {
    const start = level.platforms.find((p) => level.spawn.x >= p.x && level.spawn.x <= p.x + p.w && level.spawn.y === p.y);
    assert.ok(start, 'spawn stands on a platform');
    const seen = new Set<Rect>([start]);
    const queue = [start];
    while (queue.length > 0) {
      const a = queue.shift();
      if (!a) break;
      for (const b of level.platforms) {
        if (!seen.has(b) && reachable(a, b)) {
          seen.add(b);
          queue.push(b);
        }
      }
    }
    const lost = level.platforms.filter((p) => !seen.has(p));
    assert.equal(lost.length, 0, `unreachable: ${JSON.stringify(lost)}`);
    const exit = level.platforms.find((p) => level.goal.x >= p.x && level.goal.x <= p.x + p.w && level.goal.y + level.goal.h === p.y);
    assert.ok(exit && seen.has(exit), 'the exit platform is reachable');
  });

  test(`${level.id}: the fog starts below the spawn and is fair for a steady climber`, () => {
    const fog = level.fog;
    assert.ok(fog, 'tower levels have fog');
    assert.ok(fog.startY > level.spawn.y + 40, 'fog starts below the player');
    // A steady 60 px/s climber (well under a good player) should reach the top before being caught.
    const climbSeconds = (level.spawn.y - level.goal.y) / 60;
    const fogGain = fogRise(fog, Math.round(climbSeconds * 60));
    const climberY = level.spawn.y - 60 * climbSeconds;
    assert.ok(fog.startY - fogGain > climberY - 0, `fog reaches y ${fog.startY - fogGain} vs climber ${climberY}`);
  });

  test(`${level.id}: the spawn is safe to stand on`, () => {
    const s = spawnState(level);
    for (let i = 0; i < 30; i++) step(level, s, { left: false, right: false, jump: false, dash: false }, { modifier: null, gateOpen: true });
    assert.equal(s.dead, null);
    assert.ok(s.onGround);
    assert.ok(s.y + PLAYER_H <= level.spawn.y + 1);
  });
}
