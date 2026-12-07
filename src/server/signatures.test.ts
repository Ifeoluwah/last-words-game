import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SKINS } from '../shared/skins.ts';
import { FX, PALETTE } from '../shared/theme.ts';

test('every skin has a signature with a picker label and palette colours', () => {
  const expected: Record<string, string> = {
    default: 'cyan spark trail',
    'upvote-viper': 'flame trail',
    'downvote-phantom': 'frost mist trail',
    synthwave: 'neon grid ripple',
    glitch: 'glitch flicker',
    'gilded-fang': 'golden sparks',
  };
  for (const s of SKINS) {
    const sig = s.signature;
    assert.equal(sig.label, expected[s.id], s.id);
    const colors = [...(sig.trail?.colors ?? []), ...(sig.lunge?.colors ?? []), ...(sig.kill?.colors ?? []), ...(sig.death?.colors ?? []), ...(sig.ripple ? [sig.ripple] : [])];
    assert.ok(colors.length > 0, `${s.id} has something to show`);
    for (const c of colors) assert.ok(c in PALETTE, `${s.id}: ${c} is a palette colour`);
  }
  assert.ok(SKINS.find((s) => s.id === 'gilded-fang')?.signature.kill, 'Gilded Fang sparks on each kill');
  assert.equal(SKINS.find((s) => s.id === 'default')?.signature.trail?.when, 'boost');
});

test('signatures are cosmetic: nothing in the shared sim reads them', () => {
  for (const f of readdirSync('src/shared/snake')) {
    if (!f.endsWith('.ts')) continue;
    assert.ok(!readFileSync(`src/shared/snake/${f}`, 'utf8').includes('signature'), f);
  }
});

test('phones get a smaller particle pool and a lower emit rate', () => {
  assert.ok(FX.signature.poolMobile < FX.signature.pool);
  assert.ok(FX.signature.mobileRate < 1);
});
