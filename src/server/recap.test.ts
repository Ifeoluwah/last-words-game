import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../shared/day.ts';
import { encodePath } from '../shared/snake/replay.ts';
import { K } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import { buildRecap } from './core/recap.ts';
import { saveRun } from './core/runs.ts';
import { reportGhostKill } from './core/social.ts';
import type { Store } from './core/storeTypes.ts';
import { addTeamScore } from './core/team.ts';

// The one daily comment: yesterday's champion, top ghost hunter, today's Raid Boss, the Team War result and the
// champion's rule. Lines with nothing to say are left out.
const TODAY = '2026-12-09';
const YDAY = addDays(TODAY, -1);
const LAUNCH = '2026-11-28';
const path = encodePath(Array.from({ length: 30 }, (_, i) => [i * 10, 0, 40]).flat());

const champion = async (store: Store, withRun: boolean): Promise<void> => {
  await store.zAdd(K.board(YDAY), 't2_ann', 912);
  await store.zAdd(K.board(YDAY), 't2_bob', 300);
  await store.hSet(K.names(YDAY), { t2_ann: 'ann', t2_bob: 'bob', t2_cara: 'cara' });
  if (withRun) await saveRun(store, YDAY, 't2_ann', 'ann', 912, path, { team: 'up', skin: 'default', winner: false });
};

test('recap: every line, in order, as one comment', async () => {
  const store = createMemoryStore();
  await champion(store, true);
  // Yesterday, bob's ghost took down three Redditors and cara's one.
  await store.zAdd(K.runs(YDAY), 't2_bob', 300);
  await store.zAdd(K.runs(YDAY), 't2_cara', 200);
  for (const who of ['t2_x', 't2_y', 't2_z']) assert.ok((await reportGhostKill(store, YDAY, who, { runId: 't2_bob' })).ok);
  assert.ok((await reportGhostKill(store, YDAY, 't2_x', { runId: 't2_cara' })).ok);
  await addTeamScore(store, YDAY, 'up', 51775);
  await addTeamScore(store, YDAY, 'down', 48210);
  await store.set(K.ruleChoice(TODAY), JSON.stringify({ id: 'turbo', by: 'dana' }));
  const text = await buildRecap(store, TODAY, LAUNCH);
  assert.ok(text);
  const lines = text.split('\n\n');
  assert.equal(lines.length, 5, text);
  assert.equal(lines[0], "Yesterday's champion: u/ann with 912 points");
  assert.equal(lines[1], "Top ghost hunter: u/bob's ghost took down 3 Redditors");
  assert.equal(lines[2], "Today's Raid Boss: u/ann. Take them down for 3× loot");
  assert.match(lines[3] ?? '', /Team Upvote won Day 11 \(.+ up, .+ down\)$/);
  assert.equal(lines[4], "Today's rule: Turbo Day, chosen by u/dana");
});

test('recap: lines with no data are left out', async () => {
  const store = createMemoryStore();
  assert.equal(await buildRecap(store, TODAY, LAUNCH), null, 'a quiet day: no comment at all');
  // A champion whose run was not kept: no Raid Boss line (it cannot appear). No hunts, no Team War, no chosen rule.
  await champion(store, false);
  assert.equal(await buildRecap(store, TODAY, LAUNCH), "Yesterday's champion: u/ann with 912 points");
  // Only the Team War result, as before.
  const quiet = createMemoryStore();
  await addTeamScore(quiet, YDAY, 'down', 10);
  const war = await buildRecap(quiet, TODAY, LAUNCH);
  assert.ok(war && !war.includes('\n'), String(war));
  assert.match(war ?? '', /Team Downvote won Day 11/);
});
