import {
  AMBIENT_ORBS,
  ARENA_R,
  MAX_MASS,
  MAX_ORBS,
  ROUND_SECONDS,
  SEG_SPACING,
  SNAKES_TOTAL,
  SPAWN_ZONE,
  START_MASS,
  lengthFor,
  radiusFor,
} from './constants.ts';
import type { SkinId } from '../skins.ts';
import type { Team } from '../team.ts';
import { createRng } from './rng.ts';
import { Trail } from './trail.ts';
import { TUNING } from './tuning.ts';
import { MAX_SEGS, ORB } from './types.ts';
import type { OrbKind, Personality, Snake, SnakeKind, World } from './types.ts';

/** Most ghost snakes in one round; they take bot slots. */
export const MAX_GHOSTS = 6;

export const BOT_NAMES = [
  'Wisp', 'Gravedigger', 'Lantern', 'Hexa', 'Crypt Cat', 'Nightowl', 'Bonepile', 'Gloom', 'Mossy', 'Ember',
  'Specter', 'Cobweb', 'Moth', 'Raven', 'Cinder', 'Marrow', 'Hollow', 'Vesper', 'Thistle', 'Mire',
] as const;

/** 15 bot slots: 7 scavengers (47%), 5 ambushers (33%), 3 tail-hunters (20%). */
const PATTERN: readonly Personality[] = [
  'scavenger', 'ambusher', 'scavenger', 'hunter', 'scavenger', 'ambusher', 'scavenger', 'ambusher',
  'hunter', 'scavenger', 'ambusher', 'scavenger', 'ambusher', 'hunter', 'scavenger',
];

export const personalityFor = (slot: number): Personality => PATTERN[slot % PATTERN.length] ?? 'scavenger';

export const createWorld = (seed: number): World => ({
  seed,
  rng: createRng(seed),
  tick: 0,
  snakes: [],
  orbs: [],
  fireflies: [],
  fireflyRespawnAt: 0,
  nextId: 1,
  events: [],
  round: { t: 0, over: false, hot: null, hotIndex: 0, wallR: ARENA_R, suddenDeath: false, shield: null, shieldRespawnAt: TUNING.shield.firstSpawnSeconds, suddenDeathBegun: false },
  mods: { speed: 1, ambientOrbs: AMBIENT_ORBS, hotRadius: 1, roundSeconds: ROUND_SECONDS, snipPoints: 5, dark: false },
  playerId: null,
  ghost: null,
  lives: TUNING.lives.perRound,
  botEase: 0,
  teamWar: false,
  forgiving: false,
});

export const addOrb = (w: World, x: number, y: number, v: number, kind: OrbKind, owner?: number): void => {
  if (w.orbs.length >= MAX_ORBS && kind !== ORB.LOOT) return;
  w.orbs.push({ id: w.nextId++, x, y, v, kind, born: w.tick, ...(owner === undefined ? {} : { owner }) });
};

/** Rebuild a snake's body points from its trail. */
export const refreshBody = (s: Snake): void => {
  s.segCount = Math.min(MAX_SEGS, Math.floor(lengthFor(s.mass) / SEG_SPACING) + 1);
  s.trail.sample(s.x, s.y, SEG_SPACING, s.segCount, s.segs);
  s.r = radiusFor(s.mass);
};

/** Distance from (x, y) to the nearest body point of any snake except `ignoreId`. */
export const nearestBody = (w: World, x: number, y: number, ignoreId: number): number => {
  let best = Infinity;
  for (const o of w.snakes) {
    if (!o.alive || o.id === ignoreId) continue;
    for (let i = 0; i < o.segCount; i += 2) {
      const d = Math.hypot((o.segs[i * 2] ?? 0) - x, (o.segs[i * 2 + 1] ?? 0) - y);
      if (d < best) best = d;
    }
  }
  return best;
};

/** A spawn point away from other snakes, inside the wall. */
export const findSpawn = (w: World, ignoreId: number): { x: number; y: number } => {
  const limit = Math.min(w.round.wallR, ARENA_R) * SPAWN_ZONE;
  let best = { x: 0, y: 0 };
  let bestClear = -1;
  for (let i = 0; i < 24; i++) {
    const a = w.rng.range(0, Math.PI * 2);
    const d = Math.sqrt(w.rng.next()) * limit;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const clear = nearestBody(w, x, y, ignoreId);
    if (clear > bestClear) {
      bestClear = clear;
      best = { x, y };
    }
    if (clear > 280) break;
  }
  return best;
};

/**
 * A comeback spawn: far from big snakes. Each other snake counts as closer the heavier it is, so a
 * 200-mass monster pushes the choice well away from itself.
 */
export const findSafeSpawn = (w: World, ignoreId: number): { x: number; y: number } => {
  const limit = Math.min(w.round.wallR, ARENA_R) * SPAWN_ZONE;
  let best = { x: 0, y: 0 };
  let bestScore = -Infinity;
  for (let i = 0; i < 40; i++) {
    const a = w.rng.range(0, Math.PI * 2);
    const d = Math.sqrt(w.rng.next()) * limit;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    let score = Infinity;
    for (const o of w.snakes) {
      if (!o.alive || o.id === ignoreId) continue;
      let near = Math.hypot(o.x - x, o.y - y);
      for (let k = 3; k < o.segCount; k += 3) {
        near = Math.min(near, Math.hypot((o.segs[k * 2] ?? 0) - x, (o.segs[k * 2 + 1] ?? 0) - y));
      }
      score = Math.min(score, near - o.mass * 0.8);
    }
    if (score > bestScore) {
      bestScore = score;
      best = { x, y };
    }
  }
  return best;
};

/** Put a snake on the board at a spot, with a given length, and protect it for a moment. */
export const reviveAt = (w: World, s: Snake, x: number, y: number, angle: number, mass: number): void => {
  s.x = x;
  s.y = y;
  s.angle = angle;
  s.aim = angle;
  s.mass = mass;
  s.r = radiusFor(mass);
  s.trail = new Trail(x, y, angle, lengthFor(mass));
  s.alive = true;
  s.spawnedAt = w.round.t;
  s.boosting = false;
  s.wantBoost = false;
  s.wantLunge = false;
  s.lungeT = 0;
  s.lungeCd = 0;
  s.dropAcc = 0;
  s.thinkAt = w.tick + w.rng.int(8);
  s.shieldLeft = 0;
  s.shieldTotal = 0;
  s.shieldGraceLeft = 0;
  refreshBody(s);
};

const place = (w: World, s: Snake, safe: boolean): void => {
  const p = safe ? findSafeSpawn(w, s.id) : findSpawn(w, s.id);
  // Face the middle (with a little spread) so nobody spawns heading at the wall.
  reviveAt(w, s, p.x, p.y, Math.atan2(-p.y, -p.x) + w.rng.range(-0.25, 0.25), START_MASS);
};

export const respawn = (w: World, s: Snake, safe = false): void => {
  place(w, s, safe);
  w.events.push({ kind: 'spawn', snakeId: s.id });
};
export const addSnake = (w: World, kind: SnakeKind, name: string, personality: Personality | null, skill = 0.8): Snake => {
  const s: Snake = {
    id: w.nextId++,
    name,
    kind,
    personality,
    skill,
    colorIndex: w.snakes.length % SNAKES_TOTAL,
    alive: false,
    respawnAt: 0,
    spawnedAt: 0,
    protectedUntil: 0,
    boostBlockedUntil: 0,
    snipImmuneUntil: 0,
    shieldLeft: 0,
    shieldTotal: 0,
    shieldGraceLeft: 0,
    x: 0,
    y: 0,
    angle: 0,
    aim: 0,
    mass: START_MASS,
    r: radiusFor(START_MASS),
    trail: new Trail(0, 0, 0, 1),
    segs: new Float32Array(MAX_SEGS * 2),
    segCount: 0,
    wantBoost: false,
    wantLunge: false,
    boosting: false,
    lungeT: 0,
    lungeCd: 0,
    dropAcc: 0,
    thinkAt: 0,
    kills: 0,
    snips: 0,
    peak: START_MASS,
    deaths: 0,
  };
  w.snakes.push(s);
  place(w, s, false);
  return s;
};

/** Fill the arena: one human slot (if `withPlayer`) plus bots up to `SNAKES_TOTAL`. */
export type GhostSpec = {
  username: string;
  path: Int16Array;
  /** Who recorded it: the id that reports kills back. */
  runId: string;
  team?: Team;
  skin?: SkinId;
  winner?: boolean;
  bounty?: boolean;
};

/** False during Sudden Death (unless TUNING says otherwise): dead bots and ghost snakes stay out. Never applies to the player. */
export const othersMayReturn = (w: World): boolean => !w.round.suddenDeath || TUNING.suddenDeath.othersRespawn;

/** A ghost snake: it replays someone's recorded run. It starts out of play; the replay brings it in. */
export const addReplayGhost = (w: World, spec: GhostSpec): Snake => {
  const s = addSnake(w, 'ghost', `u/${spec.username}`, null, 1);
  s.alive = false;
  s.replay = { path: spec.path, slain: false, runId: spec.runId, bounty: spec.bounty === true };
  if (spec.team && w.teamWar) s.team = spec.team;
  if (spec.skin) s.skin = spec.skin;
  if (spec.winner) s.winner = true;
  return s;
};

export const populate = (w: World, playerName: string | null, ghosts: readonly GhostSpec[] = []): void => {
  if (playerName !== null) {
    const p = addSnake(w, 'player', playerName, null);
    w.playerId = p.id;
  }
  for (const g of ghosts.slice(0, MAX_GHOSTS)) addReplayGhost(w, g);
  let slot = 0;
  while (w.snakes.length < SNAKES_TOTAL) {
    const name = BOT_NAMES[(slot * 7 + w.seed) % BOT_NAMES.length] ?? 'Wisp';
    addSnake(w, 'bot', name, personalityFor(slot), 0.7 + w.rng.next() * 0.3);
    slot++;
  }
  for (let i = 0; i < w.mods.ambientOrbs; i++) spawnAmbient(w);
};

export const spawnAmbient = (w: World): void => {
  const a = w.rng.range(0, Math.PI * 2);
  const d = Math.sqrt(w.rng.next()) * (ARENA_R - 30);
  addOrb(w, Math.cos(a) * d, Math.sin(a) * d, w.rng.chance(0.1) ? 2 : 1, ORB.AMBIENT);
};

/** A spot for the Phase Shield pickup: well clear of the wall and of every snake's body. Falls back to the roomiest try. */
export const findShieldSpot = (w: World): { x: number; y: number } => {
  const limit = w.round.wallR * (1 - TUNING.shield.wallMargin);
  let best = { x: 0, y: 0 };
  let bestClear = -1;
  for (let i = 0; i < 24; i++) {
    const a = w.rng.range(0, Math.PI * 2);
    const d = Math.sqrt(w.rng.next()) * limit;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const clear = nearestBody(w, x, y, -1);
    if (clear > bestClear) {
      bestClear = clear;
      best = { x, y };
    }
    if (clear > TUNING.shield.bodyClearance * 2) break;
  }
  return best;
};

/**
 * A spot for a firefly: usually near the player (so it is reachable by ordinary steering), otherwise anywhere clear of
 * the wall. "Near" ignores other snakes' bodies on purpose: a firefly is meant to be easy, not a safety puzzle.
 */
export const findFireflySpot = (w: World): { x: number; y: number } => {
  const limit = w.round.wallR * (1 - TUNING.firefly.wallMargin);
  const player = getSnake(w, w.playerId);
  if (player?.alive && w.rng.chance(TUNING.firefly.nearPlayerChance)) {
    const a = w.rng.range(0, Math.PI * 2);
    const d = Math.sqrt(w.rng.next()) * TUNING.firefly.playerRange;
    const x = player.x + Math.cos(a) * d;
    const y = player.y + Math.sin(a) * d;
    const dist = Math.hypot(x, y);
    if (dist <= limit) return { x, y };
    // Too close to (or past) the wall from there: pull it back in along the same line.
    return { x: (x / dist) * limit * 0.9, y: (y / dist) * limit * 0.9 };
  }
  const a = w.rng.range(0, Math.PI * 2);
  const d = Math.sqrt(w.rng.next()) * limit;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d };
};

export const getSnake = (w: World, id: number | null): Snake | undefined =>
  id === null ? undefined : w.snakes.find((s) => s.id === id);

export const isProtected = (w: World, s: Snake): boolean =>
  w.round.t - s.spawnedAt < TUNING.spawn.protectSeconds || w.round.t < s.protectedUntil;

/** Make a snake invulnerable for a few more seconds without touching its spawn time (the bot ramp reads that). */
export const grantProtection = (w: World, s: Snake, seconds: number): void => {
  s.protectedUntil = Math.max(s.protectedUntil, w.round.t + seconds);
};

export const clampMass = (m: number): number => Math.min(MAX_MASS, m);
