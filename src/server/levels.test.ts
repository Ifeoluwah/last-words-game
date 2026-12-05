import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/levels/index.ts';
import { solveLevel } from '../shared/sim/bot.ts';

for (const level of LEVELS) {
  test(`${level.id} is beatable and sized sensibly`, () => {
    const r = solveLevel(level, { modifier: null, gateOpen: true });
    assert.ok(r.solved, `${level.id} not solved after ${r.explored} states`);
    const seconds = r.ticks / 60;
    console.log(`${level.id} "${level.name}": fastest bot clear ${seconds.toFixed(1)}s (${r.explored} states)`);
    assert.ok(seconds >= 8 && seconds <= 45, `clear time ${seconds}s out of range`);
  });

  test(`${level.id} geometry is inside bounds`, () => {
    for (const r of [...level.platforms, ...level.spikes, ...level.fakeDoors, level.goal]) {
      assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= level.width && r.y + r.h <= level.height, JSON.stringify(r));
    }
    assert.ok(level.spawn.x >= 0 && level.spawn.x <= level.width);
  });
}
