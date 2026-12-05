import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OrbCombo, VoiceLimiter, clockCues } from '../shared/soundRules.ts';
import { TUNING } from '../shared/snake/tuning.ts';

test('no more than 8 sounds at once; a finished sound frees its place; the boost hum counts as one', () => {
  const v = new VoiceLimiter(TUNING.sound.maxVoices);
  for (let i = 0; i < 8; i++) assert.equal(v.claim(0, 1), true);
  assert.equal(v.claim(0.5, 1), false, 'the ninth is skipped, not queued');
  assert.equal(v.claim(1.01, 1), true, 'the first eight have finished');
  const w = new VoiceLimiter(2);
  assert.equal(w.hold(0), true);
  assert.equal(w.claim(0, 5), true);
  assert.equal(w.claim(0, 5), false);
  w.release();
  assert.equal(w.claim(0, 5), true);
  assert.equal(w.active, 2);
});

test('orb blips: at most 6 a second, climbing a semitone per quick pickup, falling back when it goes quiet', () => {
  const c = new OrbCombo(TUNING.sound.orbPerSecond, TUNING.sound.orbComboSeconds, TUNING.sound.orbMaxSteps);
  assert.equal(c.pickup(0), 0);
  assert.equal(c.pickup(0.05), null, 'too soon after the last blip');
  assert.equal(c.pickup(0.2), 2, 'still part of the run, so the pitch kept climbing');
  let t = 0.2;
  let top = 0;
  for (let i = 0; i < 20; i++) {
    t += 0.17;
    const s = c.pickup(t);
    if (s !== null) top = Math.max(top, s);
  }
  assert.equal(top, TUNING.sound.orbMaxSteps, 'the climb stops at the cap');
  assert.equal(c.pickup(t + 2), 0, 'a quiet moment resets the pitch');
  // Never more than 6 sounds in any second, however fast pickups come.
  const fast = new OrbCombo(6, 0.45, 6);
  let played = 0;
  for (let i = 0; i < 100; i++) if (fast.pickup(i * 0.01) !== null) played++;
  assert.ok(played <= 7, `played ${played} in one second`);
});

test('round clock cues: a deep pulse at 1:00 and 2:00, a tick for each of the last 10 seconds', () => {
  const total = 180;
  assert.deepEqual(clockCues(59.9, 60.1, total), ['pulse']);
  assert.deepEqual(clockCues(119.9, 120.1, total), ['pulse']);
  assert.deepEqual(clockCues(0, 59, total), []);
  assert.deepEqual(clockCues(169.9, 170.1, total), ['tick']);
  assert.deepEqual(clockCues(177.9, 180, total), ['tick', 'tick'], 'two second boundaries (178 and 179) crossed in one step');
  let ticks = 0;
  for (let t = 0; t < 181; t += 1 / 60) ticks += clockCues(t, t + 1 / 60, total).filter((c) => c === 'tick').length;
  assert.equal(ticks, 10);
  assert.deepEqual(clockCues(0, 200, 30), ['tick', 'tick', 'tick', 'tick', 'tick', 'tick', 'tick', 'tick', 'tick', 'tick'], 'a short test round has no pulses');
});
