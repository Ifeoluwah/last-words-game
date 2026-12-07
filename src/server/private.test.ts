import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPIRED_MESSAGE, PRIVATE, isCode, isPrivateStatus, makeCode, normalizeCode } from '../shared/privateRoom.ts';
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
  assert.deepEqual([s.you, s.host.n, s.guest, s.match, s.mode, s.expiresIn], [1, 'alice', null, 0, 'coop', PRIVATE.codeSeconds]);
  assert.equal(PRIVATE.codeSeconds, 300, 'a code is good for 5 minutes');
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

const message = (r: { body: unknown }): unknown => field(r, 'message');
const S = 1000;

test('expiry: a waiting code is good for 5 minutes from creation, and polling does not stretch it', async () => {
  const store = createMemoryStore();
  const { code } = status(await call(store, HOST, 'create', {}, T0));
  // The host polls all the while: the code still ends 5 minutes after it was made.
  for (let t = 10; t < PRIVATE.codeSeconds; t += 60) await call(store, HOST, 'status', { code }, T0 + t * S);
  assert.equal(status(await call(store, HOST, 'status', { code }, T0 + 268 * S)).expiresIn, 32, 'the countdown: 0:32 left');
  assert.equal(status(await call(store, HOST, 'status', { code }, T0 + PRIVATE.codeSeconds * S)).expiresIn, 0, 'expired: the host is told');
  const late = await call(store, FRIEND, 'join', { code }, T0 + (PRIVATE.codeSeconds + 1) * S);
  assert.equal(late.status, 404);
  assert.equal(message(late), EXPIRED_MESSAGE, 'a clear "expired" message, not a generic error');
  // Redis keeps the expired room a while for that message, then drops it.
  assert.equal(store.expiries.get(K.privateRoom(code)), PRIVATE.codeSeconds + PRIVATE.expiredNoticeSeconds);
});

test('expiry: joining just in time works, and from then on the room stays open (no 5-minute limit) until the match ends', async () => {
  const store = createMemoryStore();
  const { code } = status(await call(store, HOST, 'create', {}, T0));
  const joined = await call(store, FRIEND, 'join', { code }, T0 + (PRIVATE.codeSeconds - 1) * S);
  assert.equal(joined.status, 200, 'at 4:59 the code still works');
  assert.equal(status(joined).expiresIn, null, 'no countdown once both are in');
  // Long after the code's 5 minutes, the pair is still in their room (each poll keeps it open).
  const later = T0 + 20 * 60 * S;
  for (let t = T0 + 6 * 60 * S; t <= later; t += 60 * S) assert.equal((await call(store, FRIEND, 'status', { code }, t)).status, 200);
  assert.equal(store.expiries.get(K.privateRoom(code)), PRIVATE.pairedSeconds);
  assert.equal((await call(store, HOST, 'start', { code }, later)).status, 200, 'and they can still start');
  assert.ok((store.expiries.get(K.privateRoom(code)) ?? 0) >= PRIVATE.afterRoundSeconds, 'the match keeps it open through the round');
});

test('expiry: unknown, closed and expired codes each get their own clear message; a friend leaving restarts the 5 minutes', async () => {
  const store = createMemoryStore();
  const unknown = await call(store, FRIEND, 'join', { code: 'ZZZZ' });
  assert.equal(unknown.status, 404);
  assert.notEqual(message(unknown), EXPIRED_MESSAGE);
  const closedCode = status(await call(store, HOST, 'create', {}, T0)).code;
  await call(store, HOST, 'leave', { code: closedCode }, T0 + S);
  assert.match(String(message(await call(store, FRIEND, 'join', { code: closedCode }, T0 + 2 * S))), /closed/);
  const code = await pair(store);
  await call(store, FRIEND, 'leave', { code }, T0 + 400 * S);
  assert.equal(status(await call(store, HOST, 'status', { code }, T0 + 400 * S)).expiresIn, PRIVATE.codeSeconds, 'a fresh 5 minutes to find someone');
  assert.equal((await call(store, caller('cara'), 'join', { code }, T0 + 500 * S)).status, 200);
});

test('a host who leaves closes the room for good', async () => {
  const store = createMemoryStore();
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
  assert.ok((store.expiries.get(K.privateRoom(code)) ?? 0) > PRIVATE.afterRoundSeconds);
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
