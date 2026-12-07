import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateStatus } from '../shared/privateRoom.ts';
import type { PrivateStatus } from '../shared/privateRoom.ts';
import { K } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import { handleFriend } from './core/privateApi.ts';
import type { FriendAction, FriendCaller } from './core/privateApi.ts';
import type { Store } from './core/storeTypes.ts';
import { isRecord } from '../shared/validate.ts';

// Rematch after a friend match: back to the same room's lobby, where the host picks the mode and presses START.
const T0 = 2_000_000;
const MIN = 60_000;
const caller = (name: string): FriendCaller => ({ userId: `t2_${name}`, day: '2026-12-09', profile: async () => ({ username: name, skin: 'default' }) });
const HOST = caller('alice');
const FRIEND = caller('bob');
const call = async (store: Store, who: FriendCaller, action: FriendAction, body: unknown = {}, now = T0) => handleFriend(store, who, action, body, now);
const status = (r: { body: unknown }): PrivateStatus => {
  assert.ok(isPrivateStatus(r.body), JSON.stringify(r.body));
  return r.body;
};
const message = (r: { body: unknown }): string => String(isRecord(r.body) ? r.body.message : '');

/** Both in, rivalry picked, match 1 played. */
const played = async (store: Store): Promise<string> => {
  const { code } = status(await call(store, HOST, 'create'));
  assert.deepEqual(status(await call(store, FRIEND, 'join', { code })).back, { 1: true, 2: true }, 'before the first match both are in the lobby');
  await call(store, HOST, 'mode', { code, mode: 'rivalry' });
  assert.equal(status(await call(store, HOST, 'start', { code })).match, 1);
  return code;
};

test('rematch: nothing starts by itself; each player who presses it is back in the lobby, same room and code', async () => {
  const store = createMemoryStore();
  const code = await played(store);
  assert.deepEqual(status(await call(store, HOST, 'status', { code })).back, { 1: false, 2: false }, 'both on the summary');
  assert.equal((await call(store, HOST, 'start', { code })).status, 400, 'the host must press Rematch first');
  // The friend presses Rematch first: the host's next poll shows it ("u/bob wants a rematch").
  const friendBack = status(await call(store, FRIEND, 'rematch', { code }));
  assert.deepEqual([friendBack.code, friendBack.match, friendBack.back[1], friendBack.back[2]], [code, 1, false, true]);
  const seen = status(await call(store, HOST, 'status', { code }));
  assert.equal(seen.back[2], true);
  assert.equal(seen.guest?.n, 'bob', 'still both in the room');
  // The host joins: both in the lobby, the last mode still picked.
  const lobby = status(await call(store, HOST, 'rematch', { code }));
  assert.deepEqual([lobby.back[1], lobby.back[2], lobby.mode, lobby.match], [true, true, 'rivalry', 1]);
});

test('rematch: the host switches the mode in the lobby, the friend sees it, and only START begins match 2', async () => {
  const store = createMemoryStore();
  const code = await played(store);
  await call(store, HOST, 'rematch', { code });
  const early = await call(store, HOST, 'start', { code });
  assert.equal(early.status, 400, 'the friend is not back yet');
  assert.match(message(early), /bob/);
  await call(store, FRIEND, 'rematch', { code });
  assert.equal((await call(store, FRIEND, 'mode', { code, mode: 'coop' })).status, 403, 'only the host picks');
  await call(store, HOST, 'mode', { code, mode: 'coop' });
  const friendView = status(await call(store, FRIEND, 'status', { code }));
  assert.deepEqual([friendView.mode, friendView.match], ['coop', 1], 'the friend sees the switch; nothing has started');
  assert.equal((await call(store, FRIEND, 'start', { code })).status, 403, 'only the host starts');
  const go = status(await call(store, HOST, 'start', { code }));
  assert.deepEqual([go.match, go.mode, go.back[1], go.back[2]], [2, 'coop', false, false]);
  assert.equal(status(await call(store, FRIEND, 'status', { code })).match, 2, 'the friend sees match 2 on the next poll');
});

test('rematch: a friend who leaves instead ends it for the host', async () => {
  const store = createMemoryStore();
  const code = await played(store);
  await call(store, HOST, 'rematch', { code });
  await call(store, FRIEND, 'leave', { code });
  assert.equal(status(await call(store, HOST, 'status', { code })).guest, null, 'the host sees "Friend left"');
  assert.equal((await call(store, HOST, 'start', { code })).status, 400);
  // The other way round: the host leaves, the friend's Rematch is told.
  const code2 = await played(store);
  await call(store, HOST, 'leave', { code: code2 });
  const r = await call(store, FRIEND, 'rematch', { code: code2 });
  assert.equal(r.status, 404);
});

test('rematch: the lobby stays open while both are in it (no 5-minute code limit)', async () => {
  const store = createMemoryStore();
  const code = await played(store);
  await call(store, HOST, 'rematch', { code }, T0 + 5 * MIN);
  await call(store, FRIEND, 'rematch', { code }, T0 + 5 * MIN);
  for (let t = T0 + 6 * MIN; t <= T0 + 30 * MIN; t += MIN) {
    const s = status(await call(store, FRIEND, 'status', { code }, t));
    assert.equal(s.expiresIn, null);
    await call(store, HOST, 'status', { code }, t);
  }
  assert.ok((store.expiries.get(K.privateRoom(code)) ?? 0) > 60, 'each poll keeps the room open');
  assert.equal(status(await call(store, HOST, 'start', { code }, T0 + 30 * MIN)).match, 2);
});
