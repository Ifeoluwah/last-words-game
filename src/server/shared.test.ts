import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayNumber, isValidDay, utcDay } from '../shared/day.ts';

test('day helpers use UTC', () => {
  assert.equal(utcDay(Date.parse('2026-12-08T23:59:59Z')), '2026-12-08');
  assert.equal(utcDay(Date.parse('2026-12-09T00:00:00Z')), '2026-12-09');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dayNumber('2026-12-10', '2026-12-08'), 3);
  assert.ok(isValidDay('2026-02-28'));
  assert.ok(!isValidDay('2026-02-30'));
  assert.ok(!isValidDay('hello'));
});

import { RESERVED_COLORS, ROLE, SNAKE_COLORS, snakeColor } from '../shared/theme.ts';

test('colour roles: no snake body uses a colour that means food, danger or a weak spot', () => {
  const bodies = SNAKE_COLORS.slice(1);
  for (const c of SNAKE_COLORS) assert.ok(!RESERVED_COLORS.includes(c), `${c} is reserved`);
  assert.equal(SNAKE_COLORS[0], ROLE.you);
  assert.equal(snakeColor(0), 'cyan');
  assert.equal(bodies.length, 15);
  assert.deepEqual([...ROLE.food], ['lime', 'gold']);
  assert.equal(ROLE.weak, 'amber');
  assert.ok(ROLE.danger === 'crimson' && ROLE.dangerGlow === 'magenta');
});
