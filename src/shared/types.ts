export const CAUSES = ['spike', 'door', 'fall', 'crush', 'fog', 'other'] as const;
export type Cause = (typeof CAUSES)[number];

export const MAX_TEXT = 40;
export const MAX_ECHO_POINTS = 15;
export const HIDE_AT_NET = -10;

export type Rect = { x: number; y: number; w: number; h: number };
export type MovingPlatform = Rect & { toX: number; toY: number; speed: number };
export type Gate = Rect & { opensAtDeaths: number };

/** The Reaper's fog. Its top edge rises from startY after delay seconds, speeding up to maxSpeed (px/s). */
export type FogConfig = { startY: number; delay: number; speed: number; accel: number; maxSpeed: number };
export type Point = { x: number; y: number };

export type LevelConfig = {
  id: string;
  name: string;
  width: number;
  height: number;
  tileSize: number;
  spawn: Point;
  goal: Rect;
  platforms: Rect[];
  spikes: Rect[];
  fakeSpikes: Rect[];
  movingPlatforms: MovingPlatform[];
  fakeDoors: Rect[];
  gate?: Gate;
  fog?: FogConfig;
  /** The left and right edges of the level are walls you can slide on and jump off. Default true. */
  edgeWalls?: boolean;
  /** Extra quick chips that hint at this level's gimmick. */
  chips?: string[];
};

/** Compact path before death: [x, y] pairs, rounded integers. */
export type EchoPoint = [number, number];

/** Grave as stored on the server (includes the author's user id). */
export type StoredGrave = {
  id: string;
  userId: string;
  username: string;
  x: number;
  y: number;
  text: string;
  score: number;
  createdAt: number;
  cause: Cause;
  echo?: EchoPoint[];
};

/** Grave as sent to clients (no user id). */
export type Grave = Omit<StoredGrave, 'userId'> & {
  /** True for the game's own starter graves (author is the app account, not votable). */
  official?: boolean;
};

export type VoteValue = 1 | -1;
export type VoteInput = VoteValue | 0;
export type Stats = { deaths: number; clears: number };

export type ModifierId = 'low-gravity' | 'ice' | 'inverted' | 'pitch-black';
