import type { Cause, ModifierId } from '../types.ts';

export const DT = 1 / 60;
export const PLAYER_W = 12;
export const PLAYER_H = 16;
export const RUN_SPEED = 140;
export const GRAVITY = 1500;
export const JUMP_V = -460;
export const MAX_FALL = 720;
export const COYOTE_FRAMES = 6;
export const BUFFER_FRAMES = 6;
export const ICE_ACCEL = 420;
export const ICE_DECEL = 120;

export type SimInput = { left: boolean; right: boolean; jump: boolean };

export type SimOptions = {
  modifier: ModifierId | null;
  gateOpen: boolean;
};

export type PlayerState = {
  /** Top-left of the player box. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  coyote: number;
  buffer: number;
  jumpHeld: boolean;
  tick: number;
  dead: Cause | null;
  won: boolean;
};
