import {
  AMBIENT_ORBS,
  ARENA_R,
  MAX_MASS,
  MAX_ORBS,
  ROUND_SECONDS,
  SEG_SPACING,
  SNAKES_TOTAL,
  START_MASS,
  lengthFor,
  radiusFor,
} from './constants.ts';
import { createRng } from './rng.ts';
import { Trail } from './trail.ts';
import { TUNING } from './tuning.ts';
import { MAX_SEGS, ORB } from './types.ts';
import type { OrbKind, Personality, Snake, SnakeKind, World } from './types.ts';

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
  nextId: 1,
  events: [],
  round: { t: 0, over: false, hot: null, hotIndex: 0, wallR: ARENA_R, suddenDeath: false },
  mods: { speed: 1, ambientOrbs: AMBIENT_ORBS, hotRadius: 1, roundSeconds: ROUND_SECONDS },
  playerId: null,
});

export const addOrb = (w: World, x: number, y: number, v: number, kind: OrbKind): void => {
  if (w.orbs.length >= MAX_ORBS && kind !== ORB.LOOT) return;
  w.orbs.push({ id: w.nextId++, x, y, v, kind, born: w.tick });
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
  const limit = Math.min(w.round.wallR, ARENA_R) * 0.7;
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

const place = (w: World, s: Snake): void => {
  const p = findSpawn(w, s.id);
  s.x = p.x;
  s.y = p.y;
  // Face roughly toward the middle so nobody spawns heading at the wall.
  s.angle = Math.atan2(-p.y, -p.x) + w.rng.range(-0.8, 0.8);
  s.aim = s.angle;
  s.mass = START_MASS;
  s.r = radiusFor(START_MASS);
  s.trail = new Trail(s.x, s.y, s.angle, lengthFor(START_MASS));
  s.alive = true;
  s.spawnedAt = w.round.t;
  s.boosting = false;
  s.wantBoost = false;
  s.wantLunge = false;
  s.lungeT = 0;
  s.lungeCd = 0;
  s.dropAcc = 0;
  s.thinkAt = w.tick + w.rng.int(8);
  refreshBody(s);
};

export const respawn = (w: World, s: Snake): void => {
  place(w, s);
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
  place(w, s);
  return s;
};

/** Fill the arena: one human slot (if `withPlayer`) plus bots up to `SNAKES_TOTAL`. */
export const populate = (w: World, playerName: string | null): void => {
  if (playerName !== null) {
    const p = addSnake(w, 'player', playerName, null);
    w.playerId = p.id;
  }
  let slot = 0;
  while (w.snakes.length < SNAKES_TOTAL) {
    const name = BOT_NAMES[(slot * 7 + w.seed) % BOT_NAMES.length] ?? 'Wisp';
    addSnake(w, 'bot', name, personalityFor(slot), 0.55 + w.rng.next() * 0.4);
    slot++;
  }
  for (let i = 0; i < w.mods.ambientOrbs; i++) spawnAmbient(w);
};

export const spawnAmbient = (w: World): void => {
  const a = w.rng.range(0, Math.PI * 2);
  const d = Math.sqrt(w.rng.next()) * (ARENA_R - 30);
  addOrb(w, Math.cos(a) * d, Math.sin(a) * d, w.rng.chance(0.1) ? 2 : 1, ORB.AMBIENT);
};

export const getSnake = (w: World, id: number | null): Snake | undefined =>
  id === null ? undefined : w.snakes.find((s) => s.id === id);

export const isProtected = (w: World, s: Snake): boolean => w.round.t - s.spawnedAt < TUNING.spawn.protectSeconds;

export const clampMass = (m: number): number => Math.min(MAX_MASS, m);
