import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMOTES, LIVE, liveBudget, liveChannel, packState, parseLiveEvent, parseLiveMsg, unpackState } from '../shared/live.ts';
import { joinRoom, leaveRoom, postEvent, postState } from './core/live.ts';
import { K } from './core/keys.ts';
import { createMemoryStore } from './core/memoryStore.ts';

const DAY = '2026-12-09';
const T0 = 1_000_000;
const profile = (name: string) => ({ username: name, team: 'up' as const, skin: 'default', winner: false });
const state = packState({ x: -120, y: 340, angle: 1.5, mass: 25.5, boosting: true, alive: true });

test('a state packs into 12 characters and unpacks to the same snake', () => {
  assert.equal(state.length, 12);
  const s = unpackState(state);
  assert.ok(s);
  assert.deepEqual([s.x, s.y, s.mass, s.boosting, s.alive], [-120, 340, 25.5, true, true]);
  assert.ok(Math.abs(s.angle - 1.5) < 0.03);
  assert.equal(unpackState('nope'), null);
  assert.equal(unpackState(packState({ x: 99999, y: 0, angle: 0, mass: 1, boosting: false, alive: true }))?.x, 1200, 'clamped, not trusted');
  assert.equal(liveChannel('2026-12-09', 3), 'vr_2026-12-09_3');
  assert.equal(liveChannel('a:b', 1).includes(':'), false, 'no colons in a channel name');
});

test('messages and events are checked: anything odd is dropped', () => {
  assert.equal(parseLiveMsg(null), null);
  assert.equal(parseLiveMsg({ t: 's', p: 1, d: 'bad' }), null);
  assert.equal(parseLiveMsg({ t: 's', p: 0, d: state }), null, 'slot 0 does not exist');
  assert.equal(parseLiveMsg({ t: 'z', p: 1 }), null);
  assert.deepEqual(parseLiveMsg({ t: 'e', p: 2, i: 3 }), { t: 'e', p: 2, i: 3 });
  assert.equal(parseLiveMsg({ t: 'e', p: 2, i: 9 }), null);
  assert.equal(parseLiveEvent({ t: 'd', x: 5000, y: 0, m: 10 }), null, 'out of the arena');
  assert.deepEqual(parseLiveEvent({ t: 'd', x: 1.4, y: 2.6, m: 10.2, k: 3, kn: 'Wisp' }), { t: 'd', x: 1, y: 3, m: 10, k: 3, kn: 'Wisp' });
  assert.equal(parseLiveEvent({ t: 'n', to: 99 }), null);
  assert.equal(EMOTES.length, 4);
});

test('rooms hold 9 humans, the next goes to a new room, and slots are kept per user', async () => {
  const store = createMemoryStore();
  const first = await joinRoom(store, DAY, 'u0', profile('p0'), T0);
  assert.deepEqual([first?.room, first?.pid, first?.players.length], [1, 1, 0]);
  for (let i = 1; i < LIVE.roomSize; i++) await joinRoom(store, DAY, `u${i}`, profile(`p${i}`), T0);
  const next = await joinRoom(store, DAY, 'u9', profile('p9'), T0);
  assert.equal(next?.room, 2, 'room 1 is full');
  const again = await joinRoom(store, DAY, 'u3', profile('p3'), T0 + 1000);
  assert.deepEqual([again?.room, again?.pid], [1, 4], 'same user, same slot');
  assert.equal(again?.players.length, LIVE.roomSize - 1, 'everyone else is listed');
  assert.equal(JSON.stringify(again).includes('u3'), false, 'user ids never leave the server');
  assert.equal(store.expiries.get(K.liveRoom(DAY, 1)), LIVE.staleSeconds, 'the room hash expires after 5 s of silence');
});

test('closed apps drop out: a stale entry frees its slot', async () => {
  const store = createMemoryStore();
  for (let i = 0; i < LIVE.roomSize; i++) await joinRoom(store, DAY, `u${i}`, profile(`p${i}`), T0);
  const late = await joinRoom(store, DAY, 'newcomer', profile('new'), T0 + (LIVE.staleSeconds + 1) * 1000);
  assert.equal(late?.room, 1);
  assert.equal(late?.players.length, 0, 'nobody in the room is fresh any more');
});

test('only a member can post state, a forged slot is refused, and the relay is stamped by the server', async () => {
  const store = createMemoryStore();
  const a = await joinRoom(store, DAY, 'ua', profile('alice'), T0);
  const b = await joinRoom(store, DAY, 'ub', profile('bob'), T0);
  assert.ok(a && b);
  const ok = await postState(store, DAY, 'ua', { room: a.room, p: a.pid, d: state }, T0 + 250);
  assert.deepEqual(ok?.msg, { t: 's', p: a.pid, d: state });
  assert.equal(await postState(store, DAY, 'ub', { room: a.room, p: a.pid, d: state }, T0 + 250), null, 'bob cannot post as alice');
  assert.equal(await postState(store, DAY, 'ua', { room: a.room, p: a.pid, d: 'garbage' }, T0 + 250), null);
  assert.equal(await postState(store, DAY, 'ua', { room: 99, p: a.pid, d: state }, T0 + 250), null);
  const seen = await joinRoom(store, DAY, 'uc', profile('cara'), T0 + 500);
  assert.equal(seen?.players.find((p) => p.n === 'alice')?.d, state, 'a newcomer gets the latest state');
  assert.equal(await postState(store, DAY, 'ua', { room: a.room, p: a.pid, d: state }, T0 + 60_000), null, 'too old: rejoin first');
});

test('events: death, snip, lunge relay as sent; emotes only once every 2 seconds', async () => {
  const store = createMemoryStore();
  const a = await joinRoom(store, DAY, 'ua', profile('alice'), T0);
  assert.ok(a);
  const send = (e: unknown, at: number) => postEvent(store, DAY, 'ua', { room: a.room, p: a.pid, e }, at);
  assert.deepEqual((await send({ t: 'd', x: 10, y: 20, m: 30, k: 2, kn: 'Wisp' }, T0 + 100))?.msg, { t: 'd', x: 10, y: 20, m: 30, k: 2, kn: 'Wisp', p: a.pid });
  assert.deepEqual((await send({ t: 'n', to: 2 }, T0 + 200))?.msg, { t: 'n', to: 2, p: a.pid });
  assert.deepEqual((await send({ t: 'l' }, T0 + 300))?.msg, { t: 'l', p: a.pid });
  assert.ok(await send({ t: 'e', i: 0 }, T0 + 400));
  assert.equal(await send({ t: 'e', i: 1 }, T0 + 500), null, 'a second emote straight away is dropped');
  assert.equal(store.expiries.get(K.liveEmote('ua')), LIVE.emoteGapSeconds);
  assert.equal(await send({ t: 'x' }, T0 + 600), null, 'clients cannot send leave or join messages');
  const left = await leaveRoom(store, DAY, 'ua', { room: a.room, p: a.pid }, T0 + 700);
  assert.deepEqual(left?.msg, { t: 'x', p: a.pid });
  assert.equal(await postState(store, DAY, 'ua', { room: a.room, p: a.pid, d: state }, T0 + 800), null, 'gone after leaving');
});

test('live traffic stays well under Devvit realtime cap, with every public room full and every friend match running', () => {
  assert.ok(liveBudget() <= LIVE.installMessagesPerSecond * LIVE.budgetShare, `${liveBudget()} messages a second`);
});

test('past the global cap of live players a join is refused, and that player plays with ghosts and bots', async () => {
  const store = createMemoryStore();
  const cap = LIVE.roomSize * LIVE.maxRooms;
  for (let i = 0; i < cap; i++) assert.ok(await joinRoom(store, DAY, `u${i}`, profile(`p${i}`), T0), `player ${i + 1} gets a room`);
  assert.equal(await joinRoom(store, DAY, 'late', profile('late'), T0), null, 'every room is full');
  assert.ok(await joinRoom(store, DAY, 'late', profile('late'), T0 + (LIVE.staleSeconds + 1) * 1000), 'once the others go quiet, a slot frees up');
});
