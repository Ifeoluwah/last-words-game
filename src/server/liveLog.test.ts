import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIVE } from '../shared/live.ts';
import { noteRelay } from './core/liveLog.ts';

test('relayed live messages are counted per channel and logged as one line every few seconds', () => {
  const T0 = 1_000_000;
  const ch = 'vr_test_1';
  assert.equal(noteRelay(ch, 's', true, T0), null);
  for (let i = 1; i < 40; i++) assert.equal(noteRelay(ch, 's', true, T0 + i * 125), null, 'quiet until the interval is up');
  assert.equal(noteRelay(ch, 'e', false, T0 + 5000), null);
  const line = noteRelay(ch, 'j', true, T0 + LIVE.logEverySeconds * 1000);
  assert.ok(line?.includes('41 sent, 1 failed'), line ?? '');
  assert.ok(line?.includes('s:40') && line.includes('e:1') && line.includes('j:1'), line ?? '');
  assert.equal(noteRelay(ch, 's', true, T0 + LIVE.logEverySeconds * 1000 + 100), null, 'a fresh count starts');
});
