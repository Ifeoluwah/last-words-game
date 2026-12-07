import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../shared/day.ts';
import { SKINS, isUnlocked, unlockedSkins } from '../shared/skins.ts';
import type { Career } from '../shared/skins.ts';
import { encodePath } from '../shared/snake/replay.ts';
import { draftTeam, resultLine, upShare, winnerOf } from '../shared/team.ts';
import { startRound, submitRound } from './core/board.ts';
import { addCareer, equipSkin, getCareer, grantNewSkins, unlockedFor } from './core/career.ts';
import { buildDaily } from './core/daily.ts';
import { K } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import { recordMission } from './core/mission.ts';
import { pickRuns } from './core/runs.ts';
import { chooseSkin, chooseTeam, clearGhostKills, postRun, reportGhostKill, runComment } from './core/social.ts';
import { addTeamScore, getTotals, pickTeam, wasWinner, yesterdayResult } from './core/team.ts';

const DAY = '2026-12-08';
const T0 = 1_000_000;
const stats = (o: Record<string, number | boolean> = {}) => ({ peak: 60, kills: 3, snips: 2, survived: false, lives: 3, bounty: 0, revenge: 0, rival: 0, activeSeconds: 60, ...o });
const circle = (seconds: number): string => {
  const flat: number[] = [];
  for (let i = 0; i <= seconds * 10; i++) flat.push(300 * Math.cos(i / 40), 300 * Math.sin(i / 40), 250);
  return encodePath(flat);
};
const play = async (store: ReturnType<typeof createMemoryStore>, name: string, s = stats(), extra: Record<string, unknown> = {}) => {
  await startRound(store, `t2_${name}`, T0);
  return submitRound(store, DAY, { userId: `t2_${name}`, username: name }, { mode: 'team', stats: s, path: circle(60), ...extra }, T0 + 70_000);
};

test('teams: the first answer is final, no preference drafts the team behind, scores add up per team', async () => {
  const store = createMemoryStore();
  assert.equal(await pickTeam(store, DAY, 'a', 'up'), 'up');
  assert.equal(await pickTeam(store, DAY, 'a', 'down'), 'up', 'locked for the day');
  assert.equal(await pickTeam(store, DAY, 'b', null, () => 0.9), 'down', 'a tie is settled by the random draw');
  assert.equal(await pickTeam(store, DAY, 'c', null, () => 0.1), 'up');
  await addTeamScore(store, DAY, 'up', 120);
  await addTeamScore(store, DAY, 'down', 80);
  await addTeamScore(store, DAY, 'up', 30);
  assert.deepEqual(await getTotals(store, DAY), { up: 150, down: 80 });
  assert.equal(await pickTeam(store, DAY, 'd', null, () => 0.1), 'down', 'drafted to the lower total');
  assert.equal(store.expiries.get(K.teamScore(DAY)) !== undefined, true, 'per-day totals expire');
  assert.equal(store.expiries.get(K.teamOf(DAY, 'a')) !== undefined, true);
  const r = await chooseTeam(store, DAY, undefined, { team: 'up' });
  assert.equal(r.ok, false, 'logged-out players cannot pick');
  assert.deepEqual([draftTeam({ up: 10, down: 5 }, 0.1), winnerOf({ up: 5, down: 5 }), upShare({ up: 0, down: 0 })], ['down', null, 0.5]);
  assert.equal(resultLine(12, 'down'), 'Team Downvote won Day 12');
  assert.equal(resultLine(12, 'down', true), '\u2B07\uFE0F Team Downvote won Day 12', 'the Reddit comment keeps its emoji');
});

test('every accepted round adds its score to your team, and yesterday\'s winners are remembered', async () => {
  const store = createMemoryStore();
  await pickTeam(store, DAY, 't2_ann', 'down');
  const r = await play(store, 'ann');
  assert.ok(r.ok && r.value.accepted);
  const first = r.ok ? r.value.score : 0;
  await play(store, 'ann', stats({ peak: 20, kills: 0, snips: 0 }));
  const totals = await getTotals(store, DAY);
  assert.equal(totals.up, 0);
  assert.ok(totals.down > first, 'both rounds counted, not only the best');
  // The next day, the team with the higher total won, and its members wear the badge.
  const next = addDays(DAY, 1);
  const result = await yesterdayResult(store, next);
  assert.equal(result?.winner, 'down');
  assert.equal(await wasWinner(store, next, 't2_ann'), true);
  assert.equal(await wasWinner(store, next, 't2_nobody'), false);
  const view = await buildDaily(store, { day: next, launchDay: DAY, userId: 't2_ann' });
  assert.equal(view.winnerBadge, true);
  assert.equal(view.yesterday?.winner, 'down');
});

test('skins unlock from lifetime counters, once, and can only be worn when owned', async () => {
  const none: Career = { kills: 0, snips: 0, missions: 0, wins: 0, streak: 0 };
  assert.deepEqual(unlockedSkins(none), ['default']);
  assert.equal(isUnlocked(SKINS.find((s) => s.id === 'upvote-viper') ?? SKINS[0]!, { ...none, kills: 10 }), true);
  assert.deepEqual(unlockedSkins({ kills: 10, snips: 10, missions: 5, wins: 1, streak: 3 }).length, SKINS.length);

  const store = createMemoryStore();
  await addCareer(store, 'u', { kills: 9 });
  assert.deepEqual(await grantNewSkins(store, 'u', await getCareer(store, 'u', DAY)), []);
  await addCareer(store, 'u', { kills: 1 });
  assert.deepEqual(await grantNewSkins(store, 'u', await getCareer(store, 'u', DAY)), ['upvote-viper']);
  assert.deepEqual(await grantNewSkins(store, 'u', await getCareer(store, 'u', DAY)), [], 'announced only once');
  assert.equal(await equipSkin(store, 'u', DAY, 'glitch'), null, 'still locked');
  assert.equal(await equipSkin(store, 'u', DAY, 'upvote-viper'), 'upvote-viper');
  assert.equal((await chooseSkin(store, DAY, 'u', { skin: 'upvote-viper' })).ok, true);
  assert.equal((await chooseSkin(store, DAY, 'u', { skin: 'nope' })).ok, false);
  assert.deepEqual(await unlockedFor(store, 'u', await getCareer(store, 'u', DAY)), ['default', 'upvote-viper']);
  assert.equal(store.expiries.get(K.career('u')) !== undefined, true);
});

test('rounds feed the skin counters: kills, snips, a win, and five daily missions', async () => {
  const store = createMemoryStore();
  const r = await play(store, 'kim', stats({ kills: 8, snips: 9, activeSeconds: 60 }));
  assert.ok(r.ok && r.value.newSkins.length === 0);
  const again = await play(store, 'kim', stats({ kills: 3, snips: 2, activeSeconds: 60 }));
  assert.ok(again.ok && again.value.newSkins.includes('upvote-viper') && again.value.newSkins.includes('downvote-phantom'));
  const won = await play(store, 'kim', stats({ activeSeconds: 180 }), { won: true });
  // A 180 s round cannot arrive after 70 s of real time, so it is refused and does not count as a win.
  assert.ok(won.ok && !won.value.accepted);
  await startRound(store, 't2_kim', T0);
  const real = await submitRound(store, DAY, { userId: 't2_kim', username: 'kim' }, { mode: 'team', stats: stats({ activeSeconds: 180 }), won: true }, T0 + 200_000);
  assert.ok(real.ok && real.value.newSkins.includes('gilded-fang'));
  // Missions: the Glitch Serpent needs five different days.
  for (let i = 0; i < 5; i++) {
    const day = addDays(DAY, 10 + i);
    await recordMission(store, day, { userId: 't2_kim', username: 'kim' }, { stats: stats({ peak: 900, kills: 30, snips: 40, survived: true, activeSeconds: 180 }) });
  }
  assert.equal((await getCareer(store, 't2_kim', DAY)).missions, 5);
});

test('ghost kills are credited to the ghost owner, cannot be faked, and clear once shown', async () => {
  const store = createMemoryStore();
  await play(store, 'owner');
  const ok = await reportGhostKill(store, DAY, 't2_victim', { runId: 't2_owner' });
  assert.equal(ok.ok, true);
  await reportGhostKill(store, DAY, 't2_other', { runId: 't2_owner' });
  assert.equal(await store.get(K.ghostKills('t2_owner')), '2');
  assert.equal((await reportGhostKill(store, DAY, 't2_owner', { runId: 't2_owner' })).ok, false, 'not your own ghost');
  assert.equal((await reportGhostKill(store, DAY, 't2_victim', { runId: 't2_ghostnobody' })).ok, false, 'must be a real run today');
  assert.equal((await buildDaily(store, { day: DAY, launchDay: DAY, userId: 't2_owner' })).ghostKills, 2);
  await clearGhostKills(store, 't2_owner');
  assert.equal((await buildDaily(store, { day: DAY, launchDay: DAY, userId: 't2_owner' })).ghostKills, 0);
});

test('Post my run: once a day, built from the stored result, and it puts your ghost on the bounty list', async () => {
  const store = createMemoryStore();
  await play(store, 'ann', stats({ kills: 4, snips: 2 }));
  await play(store, 'bob');
  const sent: string[] = [];
  const submit = async (text: string): Promise<void> => {
    sent.push(text);
  };
  assert.equal((await postRun(store, DAY, 12, { userId: 't2_nobody', username: 'nobody' }, submit)).ok, false, 'no finished round');
  const r = await postRun(store, DAY, 12, { userId: 't2_ann', username: 'ann' }, submit);
  assert.ok(r.ok && r.value.bounty);
  assert.match(sent[0] ?? '', /^\u{1F40D} u\/ann scored \d+ on Day 12 \(.+\): 4 kills\. Beat my ghost, it's hunting in today's arena\.$/u);
  assert.equal((await postRun(store, DAY, 12, { userId: 't2_ann', username: 'ann' }, submit)).ok, false, 'one per day');
  assert.equal(sent.length, 1);
  const runs = await pickRuns(store, DAY, 't2_bob', 8);
  assert.equal(runs.find((x) => x.username === 'ann')?.bounty, true);
  assert.equal(runs.some((x) => x.bounty && x.username !== 'ann'), false);
  assert.equal(runComment('x', 1, 'Turbo Day', '10|1|1').includes(': 1 kill. Beat my ghost'), true);
  // A failed send leaves no trace, so the player can try again.
  const failing = async (): Promise<void> => {
    throw new Error('reddit down');
  };
  await assert.rejects(postRun(store, DAY, 12, { userId: 't2_bob', username: 'bob' }, failing));
  assert.equal((await postRun(store, DAY, 12, { userId: 't2_bob', username: 'bob' }, submit)).ok, true);
});
