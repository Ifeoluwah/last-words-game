// Local dev harness: serves dist/client with the real server logic on an in-memory store.
// Usage: npm run build && node --experimental-strip-types tools/harness.mjs [port]
// Open http://localhost:5173/game.html?as=alice  (second player: ?as=bob)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMemoryStore } from '../src/server/core/memoryStore.ts';
import { recordClear, recordDeath, recordVote } from '../src/server/core/play.ts';
import { buildInit, buildSplash, gateIsOpen } from '../src/server/core/snapshot.ts';
import { getStats } from '../src/server/core/stats.ts';
import { seedGraves } from '../src/server/core/seed.ts';
import { listGhosts, submitRun } from '../src/server/core/ghosts.ts';
import { levelForDay } from '../src/server/core/days.ts';
import { buildDaily } from '../src/server/core/daily.ts';
import { startRound, submitRound } from '../src/server/core/board.ts';
import { markTutorialDone } from '../src/server/core/tutorial.ts';
import { addDays } from '../src/shared/day.ts';
import { K } from '../src/server/core/keys.ts';
import { pickRuns, saveRun, yesterdaysChampion } from '../src/server/core/runs.ts';
import { encodePath } from '../src/shared/snake/replay.ts';
import { chooseSkin, chooseTeam, clearGhostKills, listTags, postRun, reportGhostKill } from '../src/server/core/social.ts';
import { TAG_BOUNDS } from '../src/shared/tags.ts';
import { addTeamScore } from '../src/server/core/team.ts';
import { joinRoom, leaveRoom, postEvent, postState } from '../src/server/core/live.ts';
import { liveChannel } from '../src/shared/live.ts';
import { getTeam } from '../src/server/core/team.ts';
import { recordMission } from '../src/server/core/mission.ts';
import { dayNumber, utcDay } from '../src/shared/day.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'client');
const port = Number(process.argv[2] ?? 5173);
const store = createMemoryStore();
const launchDay = process.env.LAUNCH_DAY ?? utcDay();
const day = process.env.DAY ?? utcDay();
const level = levelForDay(day, launchDay);
if (process.env.SEED) await seedGraves(store, day, level, Number(process.env.SEED));

// SEEDRUNS=6 puts that many fake players' recorded runs on the day, so ghost snakes show up.
for (let i = 0; i < Number(process.env.SEEDRUNS ?? 0); i++) {
  const flat = [];
  for (let k = 0; k <= 1800; k++) flat.push(Math.round((200 + i * 90) * Math.cos(k / (60 + i * 15) + i)), Math.round((200 + i * 90) * Math.sin(k / (60 + i * 15) + i)), 150 + i * 40);
  await saveRun(store, day, `u-ghost${i}`, `Ghost${i}`, 100 + i, encodePath(flat), { team: i % 2 ? 'up' : 'down', skin: ['default', 'upvote-viper', 'downvote-phantom', 'synthwave', 'glitch', 'gold-crown'][i % 6], winner: i === 2 });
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
  await saveRun(store, yday, 'u-champ', 'Champ', 500, encodePath(flat), { team: 'down', skin: 'gold-crown', winner: false });
  await addTeamScore(store, yday, 'down', 51775);
  await addTeamScore(store, yday, 'up', 48210);
}
// Live play: the real server sends on a Devvit realtime channel; here the harness fans messages out to browsers over SSE.
const streams = new Map();
const relay = (room, msg) => {
  for (const r of streams.get(liveChannel(day, room)) ?? []) r.write(`data: ${JSON.stringify(msg)}\n\n`);
};
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.map': 'application/json' };

const who = (req) => {
  const m = /(?:^|;\s*)as=([\w-]+)/.exec(req.headers.cookie ?? '');
  const name = m?.[1] ?? 'tester';
  return { userId: `u-${name}`, username: name };
};
const info = (req) => ({ postId: 't3_harness', ...who(req), day, launchDay, dayNumber: dayNumber(day, launchDay), level });
const body = (req) => new Promise((res) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { res(JSON.parse(s)); } catch { res(null); } }); });
const send = (res, status, json) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(json)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  try {
    if (url.pathname === '/api/daily') return send(res, 200, await buildDaily(store, { day, launchDay, userId: info(req).userId }));
    if (url.pathname === '/api/runs') { const champ = await yesterdaysChampion(store, day); return send(res, 200, { runs: await pickRuns(store, day, info(req).userId, 8), champion: champ ? { username: champ.username, run: champ.run } : null }); }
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
    if (url.pathname === '/api/live/join') {
      const i = info(req);
      const joined = await joinRoom(store, day, i.userId, { username: i.username, team: await getTeam(store, day, i.userId), skin: 'default', winner: false });
      if (!joined) return send(res, 200, { room: null, pid: 0, channel: '', players: [] });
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
    if (url.pathname === '/api/last-words') { const i = info(req); return reply(await recordDeath(store, day, TAG_BOUNDS, i, await body(req))); }
    if (url.pathname === '/api/tags') return send(res, 200, await listTags(store, day, info(req).userId));
    if (url.pathname === '/api/tag-vote') return reply(await recordVote(store, day, info(req).userId, await body(req)));
    if (url.pathname === '/api/mission') { const i = info(req); const r = await recordMission(store, day, i, await body(req)); return r.ok ? send(res, 200, r.value) : send(res, r.status, r.error); }
    if (url.pathname === '/api/init') return send(res, 200, await buildInit(store, info(req)));
    if (url.pathname === '/api/splash') return send(res, 200, await buildSplash(store, info(req)));
    if (url.pathname === '/api/gate') { const s = await getStats(store, day); return send(res, 200, { deaths: s.deaths, gateOpen: gateIsOpen(level, s.deaths) }); }
    if (url.pathname === '/api/death') { const i = info(req); const r = await recordDeath(store, day, level, i, await body(req)); return r.ok ? send(res, 200, r.value) : send(res, r.status, r.error); }
    if (url.pathname === '/api/clear') { const r = await recordClear(store, day, launchDay, await body(req)); return r.ok ? send(res, 200, r.value) : send(res, r.status, r.error); }
    if (url.pathname === '/api/vote') { const r = await recordVote(store, day, info(req).userId, await body(req)); return r.ok ? send(res, 200, r.value) : send(res, r.status, r.error); }
    if (url.pathname === '/api/run') { const i = info(req); const r = await submitRun(store, day, level, i, await body(req)); return r.ok ? send(res, 200, r.value) : send(res, r.status, r.error); }
    if (url.pathname === '/api/ghosts') return send(res, 200, { ghosts: await listGhosts(store, day, info(req).userId) });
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
}).listen(port, () => console.log(`harness on http://localhost:${port}/game.html?as=alice (day ${day}, ${level.name})`));
