import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_MODIFIERS, dailyTitle, modifierFor, ruleOptions } from '../shared/daily.ts';
import { addDays } from '../shared/day.ts';
import { buildDaily } from './core/daily.ts';
import { K } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import { chooseRule, pickFor, ruleFor } from './core/rule.ts';
import { runComment } from './core/social.ts';
import type { Store } from './core/storeTypes.ts';

// Yesterday's #1 picks tomorrow's rule from three; nobody else can, and no pick means the usual rule from the date.
const TODAY = '2026-12-08';
const TOMORROW = addDays(TODAY, 1);

/** ann topped yesterday's board; bob came second. */
const seed = async (store: Store): Promise<void> => {
  const yday = addDays(TODAY, -1);
  await store.zAdd(K.board(yday), 't2_ann', 900);
  await store.zAdd(K.board(yday), 't2_bob', 400);
  await store.hSet(K.names(yday), { t2_ann: 'ann', t2_bob: 'bob' });
};

test('rule options: three different real rules, the same all day', () => {
  const a = ruleOptions(TODAY);
  assert.equal(a.length, 3);
  assert.equal(new Set(a).size, 3);
  assert.ok(a.every((id) => DAILY_MODIFIERS.some((m) => m.id === id)));
  assert.deepEqual(ruleOptions(TODAY), a);
});

test('rule pick: only the real champion, only one of the three, only once', async () => {
  const store = createMemoryStore();
  await seed(store);
  const [first, second] = ruleOptions(TODAY);
  const outside = DAILY_MODIFIERS.find((m) => !ruleOptions(TODAY).includes(m.id))?.id;
  assert.equal(await pickFor(store, TODAY, 't2_bob'), null, 'second place gets no card');
  assert.deepEqual(await pickFor(store, TODAY, 't2_ann'), ruleOptions(TODAY), 'the champion gets the three');
  assert.equal((await chooseRule(store, TODAY, 't2_bob', { rule: first })).ok, false, 'not the champion');
  assert.equal((await chooseRule(store, TODAY, undefined, { rule: first })).ok, false, 'logged out');
  assert.equal((await chooseRule(store, TODAY, 't2_ann', { rule: outside })).ok, false, 'not one of the three');
  const r = await chooseRule(store, TODAY, 't2_ann', { rule: first });
  assert.ok(r.ok);
  assert.deepEqual(r.value, { day: TOMORROW, rule: first });
  const again = await chooseRule(store, TODAY, 't2_ann', { rule: second });
  assert.equal(again.ok, false, 'once per day');
  assert.equal(await pickFor(store, TODAY, 't2_ann'), null, 'the card does not come back');
  const tomorrow = await ruleFor(store, TOMORROW);
  assert.deepEqual([tomorrow.modifier.id, tomorrow.chosenBy], [first, 'ann']);
  assert.deepEqual((await ruleFor(store, TODAY)).chosenBy, null, 'today is untouched');
});

test('rule pick: the chosen rule is the day: daily info, post title, and the Post my run text', async () => {
  const store = createMemoryStore();
  await seed(store);
  const pick = ruleOptions(TODAY).find((id) => id !== modifierFor(TOMORROW).id) ?? 'turbo';
  assert.ok((await chooseRule(store, TODAY, 't2_ann', { rule: pick })).ok);
  const daily = await buildDaily(store, { day: TOMORROW, launchDay: TODAY, userId: 't2_bob' });
  assert.deepEqual([daily.modifier, daily.ruleBy], [pick, 'ann']);
  const rule = await ruleFor(store, TOMORROW);
  assert.match(dailyTitle(2, rule.modifier, rule.chosenBy), /^Viper Rush - Day 2: .+ \(Rule chosen by u\/ann\)$/);
  assert.ok(runComment('bob', 2, rule.modifier.name, '10|1|0').includes(`(${rule.modifier.name})`));
});

test('rule pick: no choice (or too late, the post is up) falls back to the usual rule from the date', async () => {
  const store = createMemoryStore();
  await seed(store);
  const plain = await ruleFor(store, TOMORROW);
  assert.deepEqual([plain.modifier.id, plain.chosenBy], [modifierFor(TOMORROW).id, null]);
  assert.equal(dailyTitle(2, plain.modifier, plain.chosenBy), `Viper Rush - Day 2: ${modifierFor(TOMORROW).name}`);
  // Tomorrow's post went up before the champion chose: too late, the post's rule stands.
  await store.set(K.postForDay(TOMORROW), 't3_post');
  assert.equal(await pickFor(store, TODAY, 't2_ann'), null);
  const late = await chooseRule(store, TODAY, 't2_ann', { rule: ruleOptions(TODAY)[0] });
  assert.equal(late.ok, false);
  assert.equal((await ruleFor(store, TOMORROW)).chosenBy, null);
  const daily = await buildDaily(store, { day: TOMORROW, launchDay: TODAY, userId: 't2_ann' });
  assert.deepEqual([daily.modifier, daily.ruleBy], [modifierFor(TOMORROW).id, null]);
});
