import type { LevelConfig, Rect } from '../types.ts';
import { inset, overlaps, platformAt } from './geometry.ts';
import {
  BUFFER_FRAMES,
  COYOTE_FRAMES,
  DT,
  GRAVITY,
  ICE_ACCEL,
  ICE_DECEL,
  JUMP_V,
  MAX_FALL,
  PLAYER_H,
  PLAYER_W,
  RUN_SPEED,
} from './types.ts';
import type { PlayerState, SimInput, SimOptions } from './types.ts';

export const spawnState = (level: LevelConfig): PlayerState => ({
  x: level.spawn.x - PLAYER_W / 2,
  y: level.spawn.y - PLAYER_H,
  vx: 0,
  vy: 0,
  onGround: false,
  coyote: 0,
  buffer: 0,
  jumpHeld: false,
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

const gravityScale = (o: SimOptions): number => (o.modifier === 'low-gravity' ? 0.55 : 1);

const horizontalVelocity = (s: PlayerState, dir: number, o: SimOptions): number => {
  if (o.modifier !== 'ice') return dir * RUN_SPEED;
  const target = dir * RUN_SPEED;
  const rate = (dir === 0 ? ICE_DECEL : ICE_ACCEL) * DT;
  return s.vx + Math.max(-rate, Math.min(rate, target - s.vx));
};

/** Advance one fixed tick. Mutates and returns `s`. */
export const step = (
  level: LevelConfig,
  s: PlayerState,
  input: SimInput,
  opts: SimOptions,
): PlayerState => {
  if (s.dead || s.won) return s;
  const sign = opts.modifier === 'inverted' ? -1 : 1;
  const dir = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * sign;
  s.vx = horizontalVelocity(s, dir, opts);

  s.buffer = input.jump && !s.jumpHeld ? BUFFER_FRAMES : Math.max(0, s.buffer - 1);
  s.jumpHeld = input.jump;
  s.coyote = s.onGround ? COYOTE_FRAMES : Math.max(0, s.coyote - 1);
  if (s.buffer > 0 && s.coyote > 0) {
    s.vy = JUMP_V;
    s.buffer = 0;
    s.coyote = 0;
  }
  // Variable jump height: release early to cut the jump short.
  if (!input.jump && s.vy < JUMP_V * 0.45) s.vy = JUMP_V * 0.45;
  s.vy = Math.min(MAX_FALL, s.vy + GRAVITY * gravityScale(opts) * DT);

  // Carry the player with a platform they stand on.
  const nextTick = s.tick + 1;
  if (s.onGround) {
    const probe: Rect = { x: s.x, y: s.y + 1, w: PLAYER_W, h: PLAYER_H };
    level.movingPlatforms.forEach((mp) => {
      if (!overlaps(probe, platformAt(mp, s.tick))) return;
      const a = platformAt(mp, s.tick);
      const b = platformAt(mp, nextTick);
      s.x += b.x - a.x;
      s.y += b.y - a.y;
    });
  }

  const solids = solidsAt(level, nextTick, opts);
  moveX(s, s.vx * DT, solids);
  moveY(s, s.vy * DT, solids);
  s.x = Math.max(0, Math.min(level.width - PLAYER_W, s.x));
  s.tick = nextTick;

  const b = box(s);
  if (solids.some((r) => overlaps(b, r))) s.dead = 'crush';
  else if (level.spikes.some((r) => overlaps(b, inset(r, 2)))) s.dead = 'spike';
  else if (level.fakeDoors.some((r) => overlaps(b, inset(r, 6)))) s.dead = 'door';
  else if (s.y > level.height + 24) s.dead = 'fall';
  else if (overlaps(b, level.goal)) s.won = true;
  return s;
};
