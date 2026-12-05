import type { LevelConfig, Rect } from '../types.ts';
import { fogTop } from './fog.ts';
import { inset, overlaps, platformAt } from './geometry.ts';
import {
  AIR_JUMPS,
  BUFFER_FRAMES,
  COYOTE_FRAMES,
  DASH_COOLDOWN,
  DASH_FRAMES,
  DASH_SPEED,
  DOUBLE_JUMP_V,
  DT,
  FX,
  GRAVITY_DOWN,
  GRAVITY_UP,
  ICE_ACCEL,
  ICE_DECEL,
  JUMP_CUT_V,
  JUMP_V,
  MAX_FALL,
  PLAYER_H,
  PLAYER_W,
  RUN_SPEED,
  WALL_JUMP_V,
  WALL_JUMP_VX,
  WALL_LOCK_FRAMES,
  WALL_SLIDE_SPEED,
} from './types.ts';
import type { PlayerState, SimInput, SimOptions } from './types.ts';

export const spawnState = (level: LevelConfig): PlayerState => ({
  x: level.spawn.x - PLAYER_W / 2,
  y: level.spawn.y - PLAYER_H,
  vx: 0,
  vy: 0,
  onGround: false,
  wall: 0,
  coyote: 0,
  buffer: 0,
  jumpHeld: false,
  dashHeld: false,
  airJumps: AIR_JUMPS,
  dashFrames: 0,
  dashCooldown: 0,
  dashDir: 1,
  facing: 1,
  wallLock: 0,
  fx: 0,
  tick: 0,
  dead: null,
  won: false,
});

const box = (s: PlayerState): Rect => ({ x: s.x, y: s.y, w: PLAYER_W, h: PLAYER_H });

export const solidsAt = (level: LevelConfig, tick: number, opts: SimOptions): Rect[] => {
  const out: Rect[] = [...level.platforms];
  for (const mp of level.movingPlatforms) out.push(platformAt(mp, tick));
  if (level.gate && !opts.gateOpen) out.push(level.gate);
  return out;
};

const moveX = (s: PlayerState, dx: number, solids: Rect[]): void => {
  if (dx === 0) return;
  s.x += dx;
  for (const r of solids) {
    if (!overlaps(box(s), r)) continue;
    s.x = dx > 0 ? r.x - PLAYER_W : r.x + r.w;
    s.vx = 0;
  }
};

const moveY = (s: PlayerState, dy: number, solids: Rect[]): void => {
  s.y += dy;
  s.onGround = false;
  for (const r of solids) {
    if (!overlaps(box(s), r)) continue;
    if (dy >= 0) {
      s.y = r.y - PLAYER_H;
      s.onGround = true;
    } else {
      s.y = r.y + r.h;
    }
    s.vy = 0;
  }
};

/** Which side, if any, the player is pressed against: a solid block or the level edge. */
const wallSide = (level: LevelConfig, s: PlayerState, solids: Rect[]): -1 | 0 | 1 => {
  const edges = level.edgeWalls !== false;
  const left: Rect = { x: s.x - 1, y: s.y + 2, w: 1, h: PLAYER_H - 4 };
  const right: Rect = { x: s.x + PLAYER_W, y: s.y + 2, w: 1, h: PLAYER_H - 4 };
  if (solids.some((r) => overlaps(left, r)) || (edges && s.x <= 0.01)) return -1;
  if (solids.some((r) => overlaps(right, r)) || (edges && s.x >= level.width - PLAYER_W - 0.01)) return 1;
  return 0;
};

const gravityScale = (o: SimOptions): number => (o.modifier === 'low-gravity' ? 0.55 : 1);

const groundVelocity = (s: PlayerState, dir: number, o: SimOptions): number => {
  if (o.modifier !== 'ice') return dir * RUN_SPEED;
  const rate = (dir === 0 ? ICE_DECEL : ICE_ACCEL) * DT;
  return s.vx + Math.max(-rate, Math.min(rate, dir * RUN_SPEED - s.vx));
};

/** Start a jump if one is buffered and allowed: ground (with coyote time), wall, then double. */
const tryJump = (s: PlayerState): void => {
  if (s.buffer === 0) return;
  if (s.coyote > 0) {
    s.vy = JUMP_V;
    s.fx |= FX.JUMP;
  } else if (s.wall !== 0) {
    s.vy = WALL_JUMP_V;
    s.vx = -s.wall * WALL_JUMP_VX;
    s.wallLock = WALL_LOCK_FRAMES;
    s.facing = s.wall === 1 ? -1 : 1;
    s.airJumps = AIR_JUMPS;
    s.fx |= FX.WALL_JUMP;
  } else if (s.airJumps > 0) {
    s.vy = DOUBLE_JUMP_V;
    s.airJumps--;
    s.fx |= FX.DOUBLE;
  } else {
    return;
  }
  s.buffer = 0;
  s.coyote = 0;
};

/** Advance one fixed tick. Mutates and returns `s`. */
export const step = (level: LevelConfig, s: PlayerState, input: SimInput, opts: SimOptions): PlayerState => {
  if (s.dead || s.won) return s;
  s.fx = 0;
  const sign = opts.modifier === 'inverted' ? -1 : 1;
  const dir = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * sign;
  if (dir !== 0) s.facing = dir > 0 ? 1 : -1;

  const jumpPressed = input.jump && !s.jumpHeld;
  const dashPressed = input.dash && !s.dashHeld;
  s.jumpHeld = input.jump;
  s.dashHeld = input.dash;
  s.buffer = jumpPressed ? BUFFER_FRAMES : Math.max(0, s.buffer - 1);
  s.coyote = s.onGround ? COYOTE_FRAMES : Math.max(0, s.coyote - 1);
  s.dashCooldown = Math.max(0, s.dashCooldown - 1);
  s.wallLock = Math.max(0, s.wallLock - 1);
  if (s.onGround) s.airJumps = AIR_JUMPS;

  const solids = solidsAt(level, s.tick, opts);
  s.wall = s.onGround ? 0 : wallSide(level, s, solids);

  if (dashPressed && s.dashCooldown === 0 && s.dashFrames === 0) {
    s.dashFrames = DASH_FRAMES;
    s.dashCooldown = DASH_COOLDOWN;
    s.dashDir = s.facing;
    s.fx |= FX.DASH;
  }

  tryJump(s);

  if (s.dashFrames > 0) {
    // Dash: a flat burst; gravity is off while it lasts.
    s.dashFrames--;
    s.vx = s.dashDir * DASH_SPEED;
    s.vy = 0;
  } else {
    if (s.wallLock === 0) s.vx = groundVelocity(s, dir, opts);
    if (!input.jump && s.vy < JUMP_CUT_V) s.vy = JUMP_CUT_V;
    const g = (s.vy < 0 ? GRAVITY_UP : GRAVITY_DOWN) * gravityScale(opts);
    s.vy = Math.min(MAX_FALL, s.vy + g * DT);
    // Wall slide: pressing into a wall while falling slows the fall.
    if (s.wall !== 0 && s.vy > WALL_SLIDE_SPEED && dir === s.wall) s.vy = WALL_SLIDE_SPEED;
  }

  // Carry the player with a platform they stand on.
  const nextTick = s.tick + 1;
  if (s.onGround) {
    const probe: Rect = { x: s.x, y: s.y + 1, w: PLAYER_W, h: PLAYER_H };
    for (const mp of level.movingPlatforms) {
      if (!overlaps(probe, platformAt(mp, s.tick))) continue;
      const a = platformAt(mp, s.tick);
      const b = platformAt(mp, nextTick);
      s.x += b.x - a.x;
      s.y += b.y - a.y;
    }
  }

  const wasAir = !s.onGround;
  const next = solidsAt(level, nextTick, opts);
  moveX(s, s.vx * DT, next);
  moveY(s, s.vy * DT, next);
  if (s.x < 0 || s.x > level.width - PLAYER_W) {
    s.x = Math.max(0, Math.min(level.width - PLAYER_W, s.x));
    s.vx = 0;
  }
  if (wasAir && s.onGround) s.fx |= FX.LAND;
  s.tick = nextTick;

  const b = box(s);
  if (next.some((r) => overlaps(b, r))) s.dead = 'crush';
  else if (level.spikes.some((r) => overlaps(b, inset(r, 2)))) s.dead = 'spike';
  else if (level.fakeDoors.some((r) => overlaps(b, inset(r, 6)))) s.dead = 'door';
  else if (level.fog && s.y + PLAYER_H / 2 > fogTop(level.fog, nextTick)) s.dead = 'fog';
  else if (s.y > level.height + 24) s.dead = 'fall';
  else if (overlaps(b, level.goal)) s.won = true;
  return s;
};
