import type { SkinId } from '../skins.ts';
import type { Team } from '../team.ts';
import type { Rng } from './rng.ts';
import type { Trail } from './trail.ts';

export type Personality = 'scavenger' | 'ambusher' | 'hunter';
export type SnakeKind = 'player' | 'bot' | 'ghost' | 'live';

export const MAX_SEGS = 600;

/** One state received from a live player, stamped with our own round clock. */
export type LiveSample = { t: number; x: number; y: number; angle: number; mass: number; boosting: boolean; alive: boolean };

/** A scripted training dummy (first-run tutorial only): it follows a plan instead of thinking. `speed` is a share of normal speed; `turn` is radians per second for a circle. */
export type DummyPlan = { pattern: 'line' | 'circle'; heading: number; speed: number; turn: number };
export type Snake = {
  id: number;
  name: string;
  kind: SnakeKind;
  personality: Personality | null;
  /** 0..1, how sharp a bot is. */
  skill: number;
  colorIndex: number;
  alive: boolean;
  respawnAt: number;
  spawnedAt: number;
  /** Extra protection (for example after a pause) lasting until this round time. */
  protectedUntil: number;
  /** Boost is blocked until this round time (after your tail was snipped). */
  boostBlockedUntil: number;
  /** Your tail cannot be snipped again until this round time. */
  snipImmuneUntil: number;
  /** Seconds left on a Phase Shield (see TUNING.shield). While > 0 this snake passes through bodies and is passed through. */
  shieldLeft: number;
  /** Seconds the current shield activation started with (playerSeconds or botSeconds): the denominator for its countdown arc and flicker window. */
  shieldTotal: number;
  /** After the shield ends while still overlapping a body, this much grace to slide clear before normal rules resume. */
  shieldGraceLeft: number;
  /** Seconds until a shielded snake can bounce off the wall again (one bounce, one ripple, one sound). */
  bounceCd: number;
  /** Seconds left on the Magnet and the Apex Blade (player only, see TUNING.magnet / TUNING.blade), and what each started with. */
  magnetLeft: number;
  magnetTotal: number;
  bladeLeft: number;
  bladeTotal: number;
  x: number;
  y: number;
  angle: number;
  /** Heading the snake is steering toward. */
  aim: number;
  mass: number;
  r: number;
  trail: Trail;
  /** Body points, head first, interleaved x y. */
  segs: Float32Array;
  segCount: number;
  wantBoost: boolean;
  wantLunge: boolean;
  boosting: boolean;
  lungeT: number;
  lungeCd: number;
  dropAcc: number;
  thinkAt: number;
  kills: number;
  snips: number;
  peak: number;
  deaths: number;
  /** A training dummy. See DummyPlan. */
  dummy?: DummyPlan;
  /** A ghost snake plays back a recorded run instead of thinking. */
  replay?: { path: Int16Array; slain: boolean; runId: string; bounty: boolean; /** The Daily Raid Boss (see raid.ts). */ boss?: boolean };
  /** A snake owned by another player's client. We only draw it; its owner decides when it dies. */
  live?: { pid: number; buf: LiveSample[]; lastAt: number };
  /** Taken out of play to make room for a live player (a bot or ghost snake). */
  retired?: boolean;
  /** Daily team (you and ghost snakes; bots have none). */
  team?: Team;
  /** Cosmetic skin worn. */
  skin?: SkinId;
  /** Was on yesterday's winning team: wears a small badge. */
  winner?: boolean;
};

/** 0 ordinary food (boost and lunge drops are ordinary food too), 2 loot from a death. */
export const ORB = { AMBIENT: 0, LOOT: 2 } as const;
export type OrbKind = (typeof ORB)[keyof typeof ORB];

/** owner marks a dead player's own loot, which their ghost can reclaim. gold marks loot from a snake the Apex Blade sliced. */
export type Orb = { id: number; x: number; y: number; v: number; kind: OrbKind; born: number; owner?: number; gold?: true };

/** 'slice': cut down by the Apex Blade (head on its body, or losing head-to-head to it). */
export type DeathCause = 'body' | 'head' | 'wall' | 'slice';

/** The two player-only power-ups (the Phase Shield has its own state). */
export type Power = 'magnet' | 'blade';

export type GameEvent =
  | { kind: 'eat'; snakeId: number; x: number; y: number; v: number }
  | { kind: 'death'; snakeId: number; killerId: number | null; cause: DeathCause; x: number; y: number; mass: number; /** Name of a killer we cannot see (a bot or ghost on another player's screen). */ byName?: string }
  | { kind: 'lunge'; snakeId: number }
  | { kind: 'snip'; snakeId: number; victimId: number; x: number; y: number; amount: number }
  | { kind: 'spawn'; snakeId: number }
  | { kind: 'hot'; on: boolean }
  | { kind: 'revive'; x: number; y: number }
  | { kind: 'reclaim-failed'; lives: number }
  | { kind: 'round-end' }
  | { kind: 'shield-up'; snakeId: number }
  | { kind: 'shield-down'; snakeId: number; x: number; y: number }
  /** A shielded snake bounced off the wall at (x, y), the point on the wall it touched. */
  | { kind: 'shield-bounce'; snakeId: number; x: number; y: number }
  | { kind: 'power-up'; power: Power; snakeId: number }
  /** Sudden Death: the player crashed, spent a life and carries on in place (see TUNING.secondWind). */
  | { kind: 'second-wind'; snakeId: number; lives: number; x: number; y: number }
  | { kind: 'power-down'; power: Power; snakeId: number };

export type HotZone = { x: number; y: number; r: number; endsAt: number };

/** The one Phase Shield pickup on the field. Null while none is out (just picked up, or none has spawned yet). */
export type ShieldPickup = { x: number; y: number };

/** A Magnet or Apex Blade pickup on the field: at most one of each. */
export type PowerPickup = { x: number; y: number };

export type RoundState = {
  /** Seconds since the round began. */
  t: number;
  over: boolean;
  hot: HotZone | null;
  /** Index into the hot zone schedule of the next zone. */
  hotIndex: number;
  wallR: number;
  suddenDeath: boolean;
  /** The Phase Shield pickup on the field, or null while one is on cooldown (see shieldRespawnAt). */
  shield: ShieldPickup | null;
  /** Sim time the next shield may appear: TUNING.shield.firstSpawnSeconds into the round, or respawnSeconds after the last active shield (anyone's) ended. Only checked outside Sudden Death. */
  shieldRespawnAt: number;
  /** Set on the first Sudden Death tick, once its shield rules have been applied (active shields ended, centre pickup placed). */
  suddenDeathBegun: boolean;
  /** The Magnet and Apex Blade pickups (null while none is out), and when the next of each may appear. */
  magnet: PowerPickup | null;
  magnetRespawnAt: number;
  blade: PowerPickup | null;
  bladeRespawnAt: number;
};

/** The player's fast, see-through ghost after dying. Collect enough of your own death orbs in time to come back. */
export type Ghost = {
  snakeId: number;
  x: number;
  y: number;
  angle: number;
  aim: number;
  /** Seconds left. */
  left: number;
  /** Total value of the death orbs, and how much of it you must collect. */
  total: number;
  need: number;
  got: number;
  /** Mass at death; you come back with a share of it. */
  mass: number;
  killerId: number | null;
  cause: DeathCause;
  /** The death beat (slow motion on the crash) is still playing: the ghost waits, and its timer has not started. */
  hold: boolean;
};

export type WorldMods = {
  speed: number;
  ambientOrbs: number;
  hotRadius: number;
  roundSeconds: number;
  /** Round score for one tail snip. */
  snipPoints: number;
  /** Lights Out: the client draws the arena dark. */
  dark: boolean;
};

export type World = {
  seed: number;
  rng: Rng;
  tick: number;
  snakes: Snake[];
  orbs: Orb[];
  nextId: number;
  events: GameEvent[];
  round: RoundState;
  mods: WorldMods;
  /** The human's snake id, if any. */
  playerId: number | null;
  ghost: Ghost | null;
  /** The human's lives left this round. Bots and ghost snakes do not use lives. */
  lives: number;
  /** New-player ease, 0 (normal) to 1 (softest): bots hunt the human later, slower and less, and blunder more. See newPlayer.ts. */
  botEase: number;
  /** Team War round: snakes carry team badges and colours. Solo Rush and the title screen's arena have none. */
  teamWar: boolean;
  /** The tutorial arena: the human cannot die (the wall holds them in, bodies are passed through). */
  forgiving: boolean;
  /** A co-op friend match: you and your friend's live snake pass through each other (no kills, no snips). */
  coop: boolean;
};

/** What the human is asking for this tick. `aim` is an absolute heading; `turn` is -1/0/1 for keys. */
export type PlayerInput = { aim?: number; turn?: number; boost: boolean; lunge: boolean };
