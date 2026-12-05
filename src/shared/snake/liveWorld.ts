import { LIVE, unpackState } from '../live.ts';
import type { LivePlayer } from '../live.ts';
import { parseSkin } from '../skins.ts';
import { angleDiff, wrapAngle } from './geom.ts';
import { killSnake } from './combat.ts';
import { lengthFor } from './constants.ts';
import type { Snake, World } from './types.ts';
import { addSnake, refreshBody, reviveAt } from './world.ts';

/** Snakes that belong to other players' clients. They are drawn and collide as obstacles, but only their owner can kill them. */
export const liveSnakes = (w: World): Snake[] => w.snakes.filter((s) => s.live !== undefined);

export const findLive = (w: World, pid: number): Snake | undefined => w.snakes.find((s) => s.live?.pid === pid);

/** Take one bot (or, failing that, one ghost snake) out of play so the arena stays at about 16. */
const retireOne = (w: World): void => {
  const pick = w.snakes.find((s) => s.kind === 'bot' && !s.retired) ?? w.snakes.find((s) => s.replay !== undefined && !s.retired);
  if (!pick) return;
  pick.retired = true;
  pick.alive = false;
};

/** Bring a retired snake back. Bots respawn by themselves; ghost snakes pick their recording up again. */
const reinstateOne = (w: World): void => {
  const pick = w.snakes.find((s) => s.retired && s.kind === 'bot') ?? w.snakes.find((s) => s.retired);
  if (!pick) return;
  pick.retired = false;
  pick.respawnAt = w.round.t;
};

/** A new live player: a snake that waits for its first state before it appears. */
export const addLiveSnake = (w: World, p: LivePlayer): Snake => {
  const existing = findLive(w, p.p);
  if (existing) return existing;
  const s = addSnake(w, 'live', `u/${p.n}`, null, 1);
  s.alive = false;
  s.live = { pid: p.p, buf: [], lastAt: w.round.t };
  if (p.tm && w.teamWar) s.team = p.tm;
  const skin = parseSkin(p.sk);
  if (skin) s.skin = skin;
  if (p.w) s.winner = true;
  retireOne(w);
  return s;
};

/** A live player left (or timed out): their snake goes and a bot comes back. */
export const removeLive = (w: World, pid: number): void => {
  const s = findLive(w, pid);
  if (!s) return;
  w.snakes.splice(w.snakes.indexOf(s), 1);
  reinstateOne(w);
};

export const removeAllLive = (w: World): void => {
  for (const s of liveSnakes(w)) removeLive(w, s.live?.pid ?? 0);
};

/** Store a state that just arrived. */
export const pushLiveState = (w: World, s: Snake, packed: string): void => {
  const l = s.live;
  const st = unpackState(packed);
  if (!l || !st) return;
  l.lastAt = w.round.t;
  l.buf.push({ t: w.round.t, ...st });
  if (l.buf.length > 12) l.buf.shift();
};

/** Their owner says they died: it happens here too (loot spills, the feed shows it), and stale states are dropped. */
export const killLive = (w: World, s: Snake, killerId: number | null, byName?: string): void => {
  if (s.live) s.live.buf.length = 0;
  killSnake(w, s, killerId, 'body', byName);
};

/**
 * Move a live snake to where its owner was `LIVE.delaySeconds` ago, blending the two states around that moment so it
 * glides between the four-a-second updates.
 */
export const stepLive = (w: World, s: Snake): void => {
  const l = s.live;
  if (!l || s.retired) return;
  const target = w.round.t - LIVE.delaySeconds;
  while (l.buf.length > 2 && (l.buf[1]?.t ?? Infinity) <= target) l.buf.shift();
  const a = l.buf[0];
  if (!a) return;
  const b = l.buf[1];
  const k = b && b.t > a.t ? Math.max(0, Math.min(1, (target - a.t) / (b.t - a.t))) : 0;
  const alive = b && k > 0.5 ? b.alive : a.alive;
  if (!alive) {
    s.alive = false;
    return;
  }
  const x = b ? a.x + (b.x - a.x) * k : a.x;
  const y = b ? a.y + (b.y - a.y) * k : a.y;
  const angle = b ? wrapAngle(a.angle + angleDiff(a.angle, b.angle) * k) : a.angle;
  const mass = b ? a.mass + (b.mass - a.mass) * k : a.mass;
  if (!s.alive) {
    reviveAt(w, s, x, y, angle, mass);
    return;
  }
  s.x = x;
  s.y = y;
  s.angle = angle;
  s.aim = angle;
  s.mass = mass;
  s.boosting = (k > 0.5 ? b?.boosting : a.boosting) ?? false;
  s.peak = Math.max(s.peak, mass);
  s.trail.push(x, y);
  s.trail.trim(lengthFor(mass) + 24);
  refreshBody(s);
};
