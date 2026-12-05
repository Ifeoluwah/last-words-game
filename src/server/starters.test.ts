import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../shared/levels/index.ts';
import { APP_USERNAME, STARTER_ROWS, isStarterId, startersFor } from '../shared/levels/starters.ts';
import { blockReason } from './core/moderation.ts';
import { sanitizeText } from '../shared/text.ts';
import { isInBounds } from '../shared/validate.ts';

for (const level of LEVELS) {
  const rows = STARTER_ROWS[level.id] ?? [];

  test(`${level.id} has 15 to 20 clean starter graves on real surfaces`, () => {
    assert.ok(rows.length >= 15 && rows.length <= 20, `${rows.length} starters`);
    for (const r of rows) {
      assert.equal(sanitizeText(r.text), r.text, `"${r.text}" changes when sanitised`);
      assert.equal(blockReason(r.text), null, `"${r.text}" would be blocked`);
      assert.ok(isInBounds(level, r.x, r.y), `"${r.text}" is out of bounds`);
      const surfaces = [...level.platforms, ...level.movingPlatforms];
      const onSurface = surfaces.some((p) => r.x >= p.x && r.x <= p.x + p.w && Math.abs(r.y - p.y) <= 2);
      assert.ok(onSurface, `"${r.text}" (${r.x},${r.y}) is not standing on a platform`);
    }
    assert.ok(rows.some((r) => r.kind === 'tip') && rows.some((r) => r.kind === 'lie'), 'needs both tips and lies');
  });

  test(`${level.id} starters are authored by the app and marked official`, () => {
    const graves = startersFor(level.id);
    assert.equal(graves.length, rows.length);
    assert.equal(new Set(graves.map((g) => g.id)).size, graves.length);
    for (const g of graves) {
      assert.equal(g.username, APP_USERNAME);
      assert.equal(g.official, true);
      assert.ok(isStarterId(g.id));
      assert.ok(g.text.length <= 40);
    }
  });
}
