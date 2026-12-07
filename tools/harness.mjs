// Local dev harness: serves dist/client with the real server logic on an in-memory store.
// Usage: npm run build && node --experimental-strip-types tools/harness.mjs [port]
// Open http://localhost:5173/game.html?as=alice  (second player: ?as=bob)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMemoryStore } from '../src/server/core/memoryStore.ts';
import { addCareer } from '../src/server/core/career.ts';
import { touchStreak } from '../src/server/core/retention.ts';
import { buildDaily } from '../src/server/core/daily.ts';
import { startRound, submitRound } from '../src/server/core/board.ts';
import { markTutorialDone } from '../src/server/core/tutorial.ts';
import { addDays } from '../src/shared/day.ts';
import { K } from '../src/server/core/keys.ts';
import { pickRuns, saveRun, yesterdaysChampion } from '../src/server/core/runs.ts';
import { chooseRule } from '../src/server/core/rule.ts';
import { encodePath } from '../src/shared/snake/replay.ts';
import { chooseSkin, chooseTeam, clearGhostKills, postRun, reportGhostKill } from '../src/server/core/social.ts';
import { addTeamScore } from '../src/server/core/team.ts';
import { joinRoom, leaveRoom, postEvent, postState } from '../src/server/core/live.ts';
import { liveChannel } from '../src/shared/live.ts';
import { logFull, logJoin, noteRelay } from '../src/server/core/liveLog.ts';
import { handleFriend, isFriendAction } from '../src/server/core/privateApi.ts';
import { getTeam } from '../src/server/core/team.ts';
import { recordMission } from '../src/server/core/mission.ts';
import { dayNumber, utcDay } from '../src/shared/day.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'client');
const port = Number(process.argv[2] ?? 5173);
const store = createMemoryStore();
const launchDay = process.env.LAUNCH_DAY ?? utcDay();
const day = process.env.DAY ?? utcDay();

// SEEDRUNS=6 puts that many fake players' recorded runs on the day, so ghost snakes show up.
for (let i = 0; i < Number(process.env.SEEDRUNS ?? 0); i++) {
  const flat = [];
  for (let k = 0; k <= 1800; k++) flat.push(Math.round((200 + i * 90) * Math.cos(k / (60 + i * 15) + i)), Math.round((200 + i * 90) * Math.sin(k / (60 + i * 15) + i)), 150 + i * 40);
  await saveRun(store, day, `u-ghost${i}`, `Ghost${i}`, 100 + i, encodePath(flat), { team: i % 2 ? 'up' : 'down', skin: ['default', 'upvote-viper', 'downvote-phantom', 'synthwave', 'glitch', 'gilded-fang'][i % 6], winner: i === 2 });
  await addTeamScore(store, day, i % 2 ? 'up' : 'down', 2000 + i * 900);
  await store.hSet(K.best(day), { [`u-ghost${i}`]: `|5|3` });
  if (i < 2) await store.hSet(K.bounty(day), { [`u-ghost${i}`]: '1' });
}
// ...and yesterday's champion, with a run.
if (Number(process.env.SEEDRUNS ?? 0) > 0) {
  const yday = addDays(day, -1);
  // Today's team totals: TEAMSEED="up,down" (default 491,460). A 0 leaves that side empty.
  const [seedUp, seedDown] = (process.env.TEAMSEED ?? '491,460').split(',').map(Number);
  if (seedUp) await addTeamScore(store, day, 'up', seedUp);
  if (seedDown) await addTeamScore(store, day, 'down', seedDown);
  const names = ['Hexa', 'Nightowl', 'Crypt_Cat', 'Mossy', 'Ember'];
  await store.atomic([], names.flatMap((n, i) => [
    { op: 'zAdd', key: K.board(day), member: 'u-s' + i, score: 640 - i * 90 },
    { op: 'hSet', key: K.names(day), fields: { ['u-s' + i]: n } },
  ]));
  const flat = [];
  for (let k = 0; k <= 1800; k++) flat.push(Math.round(350 * Math.cos(k / 70)), Math.round(350 * Math.sin(k / 70)), 400);
  await store.atomic([], [
    { op: 'zAdd', key: K.board(yday), member: 'u-champ', score: 500 },
    { op: 'hSet', key: K.names(yday), fields: { 'u-champ': 'Champ' } },
  ]);
  // CHAMP=alice: that ?as= user tops yesterday's board instead (to see the champion's rule pick). Testing only.
  if (process.env.CHAMP) await store.atomic([], [
    { op: 'zAdd', key: K.board(yday), member: `u-${process.env.CHAMP}`, score: 900 },
    { op: 'hSet', key: K.names(yday), fields: { [`u-${process.env.CHAMP}`]: process.env.CHAMP } },
  ]);
  // Saved under the retired id on purpose: it must still play as Gilded Fang (LEGACY_SKIN_IDS), wearing the champion's crown.
  await saveRun(store, yday, 'u-champ', 'Champ', 500, encodePath(flat), { team: 'down', skin: 'gold-crown', winner: false });
  await addTeamScore(store, yday, 'down', 51775);
  await addTeamScore(store, yday, 'up', 48210);
}
// CAREER=alice:10,10,5,1 gives that ?as= user's lifetime counters (kills,snips,missions,wins) straight away, so every
// skin is unlocked without playing (a 3-day streak is recorded too, for Synthwave Wyrm). Testing only.
for (const spec of (process.env.CAREER ?? '').split(';').filter(Boolean)) {
  const [name, counts] = spec.split(':');
  const [kills, snips, missions, wins] = (counts ?? '').split(',').map(Number);
  await addCareer(store, `u-${name}`, { kills, snips, missions, wins });
  for (let i = 2; i >= 0; i--) await touchStreak(store, `u-${name}`, addDays(day, -i));
}
// ROUNDS=alice:3 records that many finished rounds for that ?as= user (past the first-round rules, like the Raid Boss). Testing only.
for (const spec of (process.env.ROUNDS ?? '').split(';').filter(Boolean)) {
  const [name, n] = spec.split(':');
  await store.hSet(K.career(`u-${name}`), { rounds: String(Number(n) || 1) });
}
// Live play: the real server sends on a Devvit realtime channel; here the harness fans messages out to browsers over SSE.
const streams = new Map();
/** Send on a live channel: the day's public rooms (`space` = the day) or a friend match's own space. */
const relayIn = (space, room, msg) => {
  for (const r of streams.get(liveChannel(space, room)) ?? []) r.write(`data: ${JSON.stringify(msg)}\n\n`);
  noteRelay(liveChannel(space, room), msg.t, true);
};
const relay = (room, msg) => relayIn(day, room, msg);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.map': 'application/json' };

const who = (req) => {
  const m = /(?:^|;\s*)as=([\w-]+)/.exec(req.headers.cookie ?? '');
  const name = m?.[1] ?? 'tester';
  return { userId: `u-${name}`, username: name };
};
const info = (req) => ({ postId: 't3_harness', ...who(req), day, launchDay, dayNumber: dayNumber(day, launchDay) });
const body = (req) => new Promise((res) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { res(JSON.parse(s)); } catch { res(null); } }); });
const send = (res, status, json) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(json)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  try {
    if (url.pathname === '/api/daily') return send(res, 200, await buildDaily(store, { day, launchDay, userId: info(req).userId }));
    if (url.pathname === '/api/runs') { const champ = await yesterdaysChampion(store, day); return send(res, 200, { runs: await pickRuns(store, day, info(req).userId, 8), champion: champ ? { username: champ.username, run: champ.run } : null }); }
    if (url.pathname === '/api/rule') { const r = await chooseRule(store, day, info(req).userId, await body(req)); return r.ok ? send(res, 200, r.value) : send(res, r.status, r.error); }
    if (url.pathname === '/api/round-start') { await startRound(store, info(req).userId); return send(res, 200, { ok: true }); }
    if (url.pathname === '/api/round') { const r = await submitRound(store, day, info(req), await body(req)); return r.ok ? send(res, 200, r.value) : send(res, r.status, r.error); }
    if (url.pathname === '/api/live/stream') {
      const channel = url.searchParams.get('channel') ?? '';
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(': ok\n\n');
      const set = streams.get(channel) ?? new Set();
      set.add(res);
      streams.set(channel, set);
      req.on('close', () => set.delete(res));
      return;
    }
    // Play with a friend: the same core handler as the Devvit route (server/routes/private.ts).
    if (url.pathname.startsWith('/api/private/')) {
      const action = url.pathname.slice('/api/private/'.length);
      if (!isFriendAction(action)) return send(res, 404, { status: 'error', code: 'not_found', message: 'Unknown call.' });
      const i = info(req);
      const r = await handleFriend(store, { userId: i.userId, day, profile: async () => ({ username: i.username, skin: i.username === 'bob' ? 'synthwave' : 'default' }) }, action, await body(req));
      if (r.relay) relayIn(r.relay.space, r.relay.room, r.relay.msg);
      return send(res, r.status, r.body);
    }
    if (url.pathname === '/api/live/join') {
      const i = info(req);
      const joined = await joinRoom(store, day, i.userId, { username: i.username, team: await getTeam(store, day, i.userId), skin: 'default', winner: false });
      if (!joined) {
        logFull(day);
        return send(res, 200, { room: null, pid: 0, channel: '', players: [] });
      }
      logJoin(liveChannel(day, joined.room), joined.pid, joined.players.length);
      relay(joined.room, joined.join);
      return send(res, 200, { room: joined.room, pid: joined.pid, channel: liveChannel(day, joined.room), players: joined.players });
    }
    if (url.pathname === '/api/live/state' || url.pathname === '/api/live/event' || url.pathname === '/api/live/leave') {
      const i = info(req);
      const b = await body(req);
      const fn = url.pathname.endsWith('state') ? postState : url.pathname.endsWith('event') ? postEvent : leaveRoom;
      const r = await fn(store, day, i.userId, b);
      if (!r) return send(res, url.pathname.endsWith('state') ? 400 : 200, { ok: false });
      relay(r.room, r.msg);
      return send(res, 200, { ok: true });
    }
    const reply = (r) => (r.ok ? send(res, 200, r.value) : send(res, r.status, r.error));
    if (url.pathname === '/api/team') return reply(await chooseTeam(store, day, info(req).userId, await body(req)));
    if (url.pathname === '/api/skin') return reply(await chooseSkin(store, day, info(req).userId, await body(req)));
    if (url.pathname === '/api/ghost-kill') return reply(await reportGhostKill(store, day, info(req).userId, await body(req)));
    if (url.pathname === '/api/tutorial/done') { await markTutorialDone(store, info(req).userId); return send(res, 200, { ok: true }); }
    if (url.pathname === '/api/ghost-kills/seen') { await clearGhostKills(store, info(req).userId); return send(res, 200, { ok: true }); }
    if (url.pathname === '/api/post-run') { const i = info(req); return reply(await postRun(store, day, i.dayNumber, i, async (text) => console.log('would comment:', text))); }
    if (url.pathname === '/api/mission') { const i = info(req); const r = await recordMission(store, day, i, await body(req)); return r.ok ? send(res, 200, r.value) : send(res, r.status, r.error); }
    if (url.pathname === '/api/comment') return send(res, 200, { posted: true });
    const file = path.join(root, url.pathname === '/' ? 'game.html' : url.pathname);
    if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
    const headers = { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' };
    const as = url.searchParams.get('as');
    if (as && /^[\w-]+$/.test(as)) headers['set-cookie'] = `as=${as}; Path=/`;
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    send(res, 500, { status: 'error', code: 'server', message: String(e) });
  }
}).listen(port, () => console.log(`harness on http://localhost:${port}/game.html?as=alice (day ${day})`));
