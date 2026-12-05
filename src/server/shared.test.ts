import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeText } from '../shared/text.ts';
import { addDays, dayNumber, isValidDay, levelIndexFor, modifierForDay, utcDay } from '../shared/day.ts';
import { alphaForScore, badgeFor, rankScore } from '../shared/ranking.ts';
import { isInBounds, parseCause, parseEcho } from '../shared/validate.ts';
import { parseLevel } from '../shared/levels/schema.ts';

test('sanitizeText strips html, controls and collapses space', () => {
  assert.equal(sanitizeText('  <b>hi</b>\u0000   there \n'), 'hi there');
  assert.equal(sanitizeText('<script>alert(1)</script>'), 'alert(1)');
  assert.equal(sanitizeText('   '), null);
  assert.equal(sanitizeText('<>'), null);
  assert.equal(sanitizeText(42), null);
});

test('sanitizeText caps at 40 characters', () => {
  assert.equal(sanitizeText('a'.repeat(60))?.length, 40);
});

test('sanitizeText removes bidi override characters', () => {
  assert.equal(sanitizeText('ab\u202Ecd'), 'ab cd');
});

test('day helpers use UTC', () => {
  assert.equal(utcDay(Date.parse('2026-12-08T23:59:59Z')), '2026-12-08');
  assert.equal(utcDay(Date.parse('2026-12-09T00:00:00Z')), '2026-12-09');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dayNumber('2026-12-10', '2026-12-08'), 3);
  assert.equal(levelIndexFor('2026-12-08', '2026-12-08', 3), 0);
  assert.equal(levelIndexFor('2026-12-11', '2026-12-08', 3), 0);
  assert.equal(levelIndexFor('2026-12-10', '2026-12-08', 3), 2);
  assert.ok(isValidDay('2026-02-28'));
  assert.ok(!isValidDay('2026-02-30'));
  assert.ok(!isValidDay('hello'));
});

test('modifier only on Sundays and rotates weekly', () => {
  assert.equal(modifierForDay('2026-12-07'), null); // Monday
  const a = modifierForDay('2026-12-06'); // Sunday
  const b = modifierForDay('2026-12-13');
  assert.ok(a && b && a !== b);
});

test('ranking score weights votes by an hour each', () => {
  const t = 1_800_000_000_000;
  assert.equal(rankScore(t, 2) - rankScore(t, 0), 7200);
  assert.equal(rankScore(t, 0), 1_800_000_000);
});

test('alpha clamps and badges trigger at thresholds', () => {
  assert.equal(alphaForScore(-50), 0.25);
  assert.equal(alphaForScore(50), 1);
  assert.equal(badgeFor(10), 'guardian');
  assert.equal(badgeFor(9), null);
  assert.equal(badgeFor(-5), 'liar');
  assert.equal(badgeFor(-4), null);
});

test('coordinate and echo validation', () => {
  const b = { width: 960, height: 540 };
  assert.ok(isInBounds(b, 0, 540));
  assert.ok(!isInBounds(b, -1, 10));
  assert.ok(!isInBounds(b, 10, 541));
  assert.ok(!isInBounds(b, Number.NaN, 10));
  assert.ok(!isInBounds(b, '5', 10));
  assert.equal(parseCause('door'), 'door');
  assert.equal(parseCause('lava'), null);
  assert.equal(parseEcho(b, undefined), undefined);
  assert.deepEqual(parseEcho(b, [[1.4, 2.6]]), [[1, 3]]);
  assert.equal(parseEcho(b, Array.from({ length: 16 }, () => [1, 1])), null);
  assert.equal(parseEcho(b, [[2000, 1]]), null);
  assert.equal(parseEcho(b, [[1]]), null);
});

test('parseLevel rejects malformed levels', () => {
  assert.throws(() => parseLevel({}));
  assert.throws(() => parseLevel(null));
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
