import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, missionFor, missionLabel, missionMet, statsLookPossible } from '../shared/mission.ts';
import type { RoundStats } from '../shared/mission.ts';
import { buildDaily } from './core/daily.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import { K, TTL_SECONDS } from './core/keys.ts';
import { isMissionDone, recordMission } from './core/mission.ts';

const stats = (o: Partial<RoundStats> = {}): RoundStats => ({ peak: 20, kills: 0, snips: 0, survived: false, lives: 3, bounty: 0, revenge: 0, rival: 0, activeSeconds: 100, ...o });
const mission = (id: string) => MISSIONS.find((m) => m.id === id) ?? missionFor('2026-12-08');

test('the daily mission comes from the date, and each kind is judged on its own stat', () => {
  assert.equal(missionFor('2026-12-08').id, missionFor('2026-12-08').id);
  assert.equal(missionMet(mission('snip-3'), stats({ snips: 2 })), false);
  assert.equal(missionMet(mission('snip-3'), stats({ snips: 3 })), true);
  assert.equal(missionMet(mission('len-150'), stats({ peak: 151 })), true);
  assert.equal(missionMet(mission('survive'), stats({ survived: false })), false);
  assert.equal(missionLabel(mission('snip-3'), stats({ snips: 1 })), 'Snip 3 tails  1/3');
});

test('impossible stats are refused', () => {
  assert.equal(statsLookPossible(stats({ snips: 40, activeSeconds: 30 })), false);
  assert.equal(statsLookPossible(stats({ peak: 5000 })), false);
  assert.equal(statsLookPossible(stats({ survived: true, activeSeconds: 40 })), false);
  assert.equal(statsLookPossible(stats({ survived: true, activeSeconds: 180 })), true);
});

test('completion is kept per user per day in one expiring hash', async () => {
  const store = createMemoryStore();
  const day = '2026-12-08';
  const m = missionFor(day);
  const good: RoundStats = { peak: 400, kills: Math.min(m.kind === 'kills' ? m.target : 0, 80), snips: m.kind === 'snips' ? m.target : 0, survived: m.kind === 'survive', lives: 3, bounty: 0, revenge: 0, rival: 0, activeSeconds: 180 };
  const a = { userId: 't2_a', username: 'a' };
  assert.equal(await isMissionDone(store, day, a.userId), false);
  const miss = await recordMission(store, day, a, { stats: { ...good, peak: 12, kills: 0, snips: 0, survived: false } });
  assert.deepEqual(miss.ok && miss.value, { done: false, newSkins: [] });
  const hit = await recordMission(store, day, a, { stats: good });
  assert.deepEqual(hit.ok && hit.value, { done: true, newSkins: [] });
  assert.equal(await isMissionDone(store, day, a.userId), true);
  assert.equal(await isMissionDone(store, day, 't2_b'), false, 'other users are unaffected');
  assert.equal(store.expiries.get(K.mission(day)), TTL_SECONDS);
  assert.equal((await buildDaily(store, { day, launchDay: day, userId: a.userId })).missionDone, true);
  const bad = await recordMission(store, day, a, { stats: 'nope' });
  assert.equal(bad.ok, false);
  const anon = await recordMission(store, day, { userId: undefined, username: 'x' }, { stats: good });
  assert.equal(anon.ok, false);
});
