import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_MODIFIERS, dailyTitle, modifierById, modifierFor, modsFor } from '../shared/daily.ts';
import { addDays } from '../shared/day.ts';
import { AMBIENT_ORBS, BASE_SPEED, DT } from '../shared/snake/constants.ts';
import { roundScore } from '../shared/snake/score.ts';
import { stepWorld } from '../shared/snake/step.ts';
import { Trail } from '../shared/snake/trail.ts';
import { addSnake, createWorld, refreshBody } from '../shared/snake/world.ts';

test('the daily modifier comes from the date: stable per day, and all five show up', () => {
  assert.equal(modifierFor('2026-12-08').id, modifierFor('2026-12-08').id);
  const seen = new Set<string>();
  let day = '2026-12-01';
  for (let i = 0; i < 60; i++) {
    seen.add(modifierFor(day).id);
    day = addDays(day, 1);
  }
  assert.equal(seen.size, DAILY_MODIFIERS.length);
  for (const m of DAILY_MODIFIERS) assert.equal(modifierById(m.id)?.name, m.name);
});

test('each modifier changes the world the way it says', () => {
  const base = createWorld(1).mods;
  const by = (id: string) => modsFor(modifierById(id) ?? modifierFor('2026-12-08'), base);
  assert.equal(by('tail-frenzy').snipPoints, 10);
  assert.equal(by('turbo').speed, 1.3);
  assert.equal(by('feast').ambientOrbs, AMBIENT_ORBS * 2);
  assert.equal(by('lights-out').dark, true);
  assert.ok(by('big-hot').hotRadius > 1.5);
  assert.equal(by('lights-out').snipPoints, 5, 'other rules stay normal');
});

test('Tail Frenzy doubles what a snip is worth, and Turbo Day makes everyone 30% faster', () => {
  assert.equal(roundScore(20, 0, 3, 10) - roundScore(20, 0, 3, 5), 15);
  const run = (mul: number): number => {
    const w = createWorld(1);
    w.mods.ambientOrbs = 0;
    w.mods.speed = mul;
    const s = addSnake(w, 'ghost', 'g', null, 1);
    s.x = 0;
    s.y = 0;
    s.angle = 0;
    s.aim = 0;
    s.trail = new Trail(0, 0, 0, 100);
    s.spawnedAt = -100;
    refreshBody(s);
    for (let i = 0; i < 60; i++) stepWorld(w, undefined);
    return s.x;
  };
  assert.ok(Math.abs(run(1) - BASE_SPEED) < 3 * DT * BASE_SPEED);
  assert.ok(Math.abs(run(1.3) / run(1) - 1.3) < 0.02);
});

test('the daily post title carries the day number and the modifier', () => {
  assert.equal(dailyTitle(12, modifierById('tail-frenzy') ?? modifierFor('x')), 'Soul Serpent \u2014 Day 12: Tail Frenzy');
});
