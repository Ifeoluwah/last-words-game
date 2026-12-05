import type { Cause, ModifierId } from '../types.ts';

export const DT = 1 / 60;
export const PLAYER_W = 12;
export const PLAYER_H = 16;

// Movement tuning. Snappy: instant turns, strong gravity, faster falling than rising.
export const RUN_SPEED = 200;
export const GRAVITY_UP = 2000;
export const GRAVITY_DOWN = 3100;
export const MAX_FALL = 900;
export const JUMP_V = -650;
/** Releasing jump early cuts the rise to this speed (variable jump height). */
export const JUMP_CUT_V = -260;
export const DOUBLE_JUMP_V = -570;
export const AIR_JUMPS = 1;
export const COYOTE_FRAMES = 7;
export const BUFFER_FRAMES = 7;

export const DASH_SPEED = 600;
export const DASH_FRAMES = 9;
/** Frames from the start of one dash until the next may begin. */
export const DASH_COOLDOWN = 48;

export const WALL_SLIDE_SPEED = 110;
export const WALL_JUMP_V = -620;
export const WALL_JUMP_VX = 250;
export const WALL_LOCK_FRAMES = 8;

export const ICE_ACCEL = 520;
export const ICE_DECEL = 150;

export type SimInput = { left: boolean; right: boolean; jump: boolean; dash: boolean };

export type SimOptions = {
  modifier: ModifierId | null;
  gateOpen: boolean;
};

/** What happened this tick, for sound and effects. Bit flags. */
export const FX = { JUMP: 1, DOUBLE: 2, DASH: 4, WALL_JUMP: 8, LAND: 16 } as const;

export type PlayerState = {
  /** Top-left of the player box. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  /** -1 touching a wall on the left, 1 on the right, 0 none. */
  wall: -1 | 0 | 1;
  coyote: number;
  buffer: number;
  jumpHeld: boolean;
  dashHeld: boolean;
  airJumps: number;
  dashFrames: number;
  dashCooldown: number;
  dashDir: -1 | 1;
  facing: -1 | 1;
  wallLock: number;
  /** FX flags set during the latest step. */
  fx: number;
  tick: number;
  dead: Cause | null;
  won: boolean;
};
