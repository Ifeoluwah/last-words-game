import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRIVATE, isCode, isPrivateStatus, makeCode, normalizeCode } from '../shared/privateRoom.ts';
import type { PrivateStatus } from '../shared/privateRoom.ts';
import type { RoundStats } from '../shared/mission.ts';
import { getBoard, startRound, submitRound } from './core/board.ts';
import { K } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';
import { handleFriend } from './core/privateApi.ts';
import type { FriendAction, FriendCaller } from './core/privateApi.ts';
import { getTotals } from './core/team.ts';
import type { Store } from './core/storeTypes.ts';
import { isRecord } from '../shared/validate.ts';

const DAY = '2026-12-09';
const T0 = 1_000_000;
const caller = (name: string): FriendCaller => ({ userId: `t2_${name}`, day: DAY, profile: async () => ({ username: name, skin: name === 'bob' ? 'synthwave' : 'default' }) });
const HOST = caller('alice');
const FRIEND = caller('bob');

const call = async (store: Store, who: FriendCaller, action: FriendAction, body: unknown = {}, now = T0) => handleFriend(store, who, action, body, now);
const status = (r: { body: unknown }): PrivateStatus => {
  assert.ok(isPrivateStatus(r.body), JSON.stringify(r.body));
  return r.body;
};
const field = (r: { body: unknown }, key: string): unknown => (isRecord(r.body) ? r.body[key] : undefined);

/** A room with both players in it. */
const pair = async (store: Store, host = HOST, friend = FRIEND): Promise<string> => {
  const made = await call(store, host, 'create');
  const { code } = status(made);
  assert.equal((await call(store, friend, 'join', { code })).status, 200);
  return code;
};

test('codes: four letters, never O, I, 0 or 1; typing is forgiving', () => {
  let seed = 7;
  const rand = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 500; i++) {
    const c = makeCode(rand);
    assert.ok(isCode(c), c);
    assert.ok(!/[OI01]/.test(c), c);
  }
  assert.equal(normalizeCode(' ab-cd '), 'ABCD');
  assert.equal(normalizeCode('abcdef'), 'ABCD', 'a pasted code longer than four is cut');
  assert.equal(isCode('AB0D'), false);
  assert.equal(isCode('ABOD'), false);
  assert.equal(isCode('abcd'), false, 'the server wants capitals; the client makes them');
});

test('create: you are the host, waiting 1/2, in a short-lived room', async () => {
  const store = createMemoryStore();
  const r = await call(store, HOST, 'create');
  assert.equal(r.status, 200);
  const s = status(r);
  assert.ok(isCode(s.code));
  assert.deepEqual([s.you, s.host.n, s.guest, s.match, s.mode], [1, 'alice', null, 0, 'coop']);
  assert.equal(store.expiries.get(K.privateRoom(s.code)), PRIVATE.lobbySeconds);
});

test('join: the friend gets in once; the host sees them; a third player, your own code and bad codes are refused', async () => {
  const store = createMemoryStore();
  const { code } = status(await call(store, HOST, 'create'));
  assert.equal((await call(store, HOST, 'join', { code })).status, 400, 'your own code');
  assert.equal((await call(store, FRIEND, 'join', { code: 'ZZZZ' })).status, 404, 'no such room');
  assert.equal((await call(store, FRIEND, 'join', { code: 'AB1' })).status, 400, 'not a code');
  const joined = await call(store, FRIEND, 'join', { code });
  assert.equal(joined.status, 200);
  assert.deepEqual([status(joined).you, status(joined).guest?.n, status(joined).guest?.sk], [2, 'bob', 'synthwave']);
  assert.equal((await call(store, FRIEND, 'join', { code })).status, 200, 'joining again is harmless');
  assert.equal((await call(store, caller('cara'), 'join', { code })).status, 403, 'two players only');
  assert.equal(status(await call(store, HOST, 'status', { code })).guest?.n, 'bob');
  assert.equal((await call(store, caller('cara'), 'status', { code })).status, 403, 'outsiders cannot look in');
});

test('expiry: an abandoned room is gone, and its code with it', async () => {
  const store = createMemoryStore();
  const { code } = status(await call(store, HOST, 'create'));
  // Redis drops the key after PRIVATE.lobbySeconds without a poll; the memory store only records the expiry.
  assert.equal(store.expiries.get(K.privateRoom(code)), PRIVATE.lobbySeconds);
  await store.del(K.privateRoom(code));
  assert.equal((await call(store, FRIEND, 'join', { code })).status, 404);
  // A host who leaves closes the room for good.
  const again = status(await call(store, HOST, 'create')).code;
  await call(store, HOST, 'leave', { code: again });
  assert.equal((await call(store, FRIEND, 'join', { code: again })).status, 404);
});

test('start: host only, friend required, mode is the host choice; the room then lives through the round', async () => {
  const store = createMemoryStore();
  const { code } = status(await call(store, HOST, 'create'));
  assert.equal((await call(store, HOST, 'start', { code })).status, 400, 'no friend yet');
  await call(store, FRIEND, 'join', { code });
  assert.equal((await call(store, FRIEND, 'mode', { code, mode: 'rivalry' })).status, 403);
  assert.equal(status(await call(store, HOST, 'mode', { code, mode: 'rivalry' })).mode, 'rivalry');
  assert.equal((await call(store, FRIEND, 'start', { code })).status, 403);
  const s = status(await call(store, HOST, 'start', { code }));
  assert.equal(s.match, 1);
  assert.equal(status(await call(store, FRIEND, 'status', { code })).match, 1, 'the friend sees the start on the next poll');
  assert.ok((store.expiries.get(K.privateRoom(code)) ?? 0) > PRIVATE.lobbySeconds);
});

test('the live part of a match runs on its own channel, for the two members only', async () => {
  const store = createMemoryStore();
  const code = await pair(store);
  assert.equal((await call(store, HOST, 'live/join', { code })).status, 400, 'no match yet');
  await call(store, HOST, 'start', { code });
  const a = await call(store, HOST, 'live/join', { code });
  const b = await call(store, FRIEND, 'live/join', { code });
  assert.equal(field(a, 'channel'), `vr_p${code}1_1`);
  const players = field(b, 'players');
  assert.ok(Array.isArray(players) && players.length === 1, 'the friend sees the host');
  assert.equal(b.relay?.msg.t, 'j');
  assert.equal((await call(store, caller('cara'), 'live/join', { code })).status, 400, 'an outsider cannot join the match');
});

test('only a few friend matches run at once (the realtime budget); a finished one frees its slot', async () => {
  const store = createMemoryStore();
  for (let i = 0; i < PRIVATE.maxActive; i++) {
    const code = await pair(store, caller(`h${i}`), caller(`g${i}`));
    assert.equal((await call(store, caller(`h${i}`), 'start', { code })).status, 200);
  }
  const code = await pair(store, caller('late'), caller('later'));
  assert.equal((await call(store, caller('late'), 'start', { code })).status, 429);
  assert.equal((await call(store, caller('h0'), 'leave', { code: status(await call(store, caller('h0'), 'create')).code })).status, 200);
  assert.equal((await call(store, caller('late'), 'start', { code })).status, 429, 'leaving some other room frees nothing');
  assert.equal((await call(store, caller('late'), 'start', { code }, T0 + 400_000)).status, 200, 'once the others have ended');
});

const stats: RoundStats = { peak: 120, kills: 3, snips: 2, survived: false, lives: 3, bounty: 0, revenge: 0, rival: 0, activeSeconds: 100 };

test('scores never reach the daily board or team totals: results stay in the room, and a solo round left open is closed', async () => {
  const store = createMemoryStore();
  const alice = { userId: HOST.userId, username: 'alice' };
  // Alice had a solo round open when she started the friend match.
  await startRound(store, alice.userId, T0 - 10_000);
  const code = await pair(store);
  const started = status(await call(store, HOST, 'start', { code }));
  const r1 = await call(store, HOST, 'result', { code, match: started.match, score: 412 });
  const r2 = await call(store, FRIEND, 'result', { code, match: started.match, score: 300 });
  assert.deepEqual(status(r2).results, { 1: 412, 2: 300 });
  assert.equal(r1.status, 200);
  assert.equal((await call(store, HOST, 'result', { code, match: 7, score: 1 })).status, 400, 'only the current match');
  const sub = await submitRound(store, DAY, alice, { mode: 'team', stats }, T0 + 180_000);
  assert.ok(sub.ok, JSON.stringify(sub));
  assert.equal(sub.value.accepted, false, 'nothing from the friend match can be submitted');
  const board = await getBoard(store, DAY, alice.userId);
  assert.equal(board.top.length, 0);
  assert.equal(board.me?.best, undefined);
  assert.deepEqual(await getTotals(store, DAY), { up: 0, down: 0 });
});

test('a host who leaves frees their match slot at once', async () => {
  const store = createMemoryStore();
  const codes: string[] = [];
  for (let i = 0; i < PRIVATE.maxActive; i++) {
    const code = await pair(store, caller(`h${i}`), caller(`g${i}`));
    await call(store, caller(`h${i}`), 'start', { code });
    codes.push(code);
  }
  const code = await pair(store, caller('late'), caller('later'));
  assert.equal((await call(store, caller('late'), 'start', { code })).status, 429);
  await call(store, caller('h0'), 'leave', { code: codes[0] });
  assert.equal((await call(store, caller('late'), 'start', { code })).status, 200);
});
