import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEGACY_SKIN_IDS, SKINS, parseSkin, skinById } from '../shared/skins.ts';
import { getEquipped, grantNewSkins, unlockedFor } from './core/career.ts';
import { K } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import { loadRun } from './core/runs.ts';

const DAY = '2026-12-07';
const winner = { kills: 0, snips: 0, missions: 0, wins: 1, streak: 0 };

test('Gold Crown Wyrm is now Gilded Fang: new id, new name, horns instead of a crown, same unlock', () => {
  const g = SKINS.find((s) => s.id === 'gilded-fang');
  assert.ok(g);
  assert.equal(g.name, 'Gilded Fang');
  assert.equal(g.deco, 'fang');
  assert.deepEqual(g.unlock, { kind: 'wins', target: 1 });
  assert.ok(!SKINS.some((s) => s.name.includes('Crown')), 'no skin is called Crown any more');
  assert.equal(LEGACY_SKIN_IDS['gold-crown'], 'gilded-fang');
});

test('the old id still reads as Gilded Fang anywhere a skin id arrives', () => {
  assert.equal(parseSkin('gold-crown'), 'gilded-fang');
  assert.equal(parseSkin('gilded-fang'), 'gilded-fang');
  assert.equal(skinById('gold-crown').name, 'Gilded Fang', 'a live player on an old client');
  assert.equal(skinById('nonsense').id, 'default');
  assert.equal(parseSkin(42), null);
});

test('a player who had Gold Crown keeps it as Gilded Fang, the record is rewritten, and it is not announced as new', async () => {
  const store = createMemoryStore();
  await store.hSet(K.skins('u1'), { 'gold-crown': '1', glitch: '1' });
  await store.set(K.skinEq('u1'), 'gold-crown');

  const unlocked = await unlockedFor(store, 'u1', winner);
  assert.ok(unlocked.includes('gilded-fang'));
  assert.ok(unlocked.includes('glitch'), 'other skins untouched');
  const kept = await store.hGetAll(K.skins('u1'));
  assert.equal(kept['gilded-fang'], '1');
  assert.equal(kept['gold-crown'], undefined, 'old field removed');

  assert.equal(await getEquipped(store, 'u1', unlocked), 'gilded-fang');
  assert.equal(await store.get(K.skinEq('u1')), 'gilded-fang', 'equipped value saved under the new id');

  assert.deepEqual(await grantNewSkins(store, 'u1', winner), [], 'nothing new to announce');
});

test('migration also works when the old record is read by grantNewSkins first', async () => {
  const store = createMemoryStore();
  await store.hSet(K.skins('u2'), { 'gold-crown': '1' });
  assert.deepEqual(await grantNewSkins(store, 'u2', winner), []);
  assert.equal((await store.hGetAll(K.skins('u2')))['gold-crown'], undefined);
});

test('a ghost run saved with the old id plays as Gilded Fang', async () => {
  const store = createMemoryStore();
  await store.hSet(`run:${DAY}:u3`, { username: 'Old', score: '120', path: 'AAAA', skin: 'gold-crown', winner: '0' });
  const run = await loadRun(store, DAY, 'u3');
  assert.equal(run?.skin, 'gilded-fang');
});
