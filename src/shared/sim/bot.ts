import type { LevelConfig } from '../types.ts';
import { spawnState, step } from './step.ts';
import type { PlayerState, SimInput, SimOptions } from './types.ts';

const FRAMES_PER_MOVE = 6;
const MOVES: SimInput[] = [];
for (const left of [false, true]) {
  for (const right of [false, true]) {
    if (left && right) continue;
    for (const jump of [false, true]) MOVES.push({ left, right, jump });
  }
}

const keyOf = (s: PlayerState, timed: boolean): string =>
  [
    Math.round(s.x / 4),
    Math.round(s.y / 4),
    Math.round(s.vx / 70),
    Math.round(s.vy / 120),
    s.onGround ? 1 : 0,
    s.jumpHeld ? 1 : 0,
    timed ? Math.floor(s.tick / FRAMES_PER_MOVE) % 200 : 0,
  ].join(',');

const clone = (s: PlayerState): PlayerState => ({ ...s });

export type BotResult = { solved: boolean; ticks: number; explored: number };

/** Breadth-first search over 6-frame input macros. Used only by tests to prove a level is beatable. */
export const solveLevel = (
  level: LevelConfig,
  opts: SimOptions,
  maxTicks = 3600,
  maxStates = 600_000,
): BotResult => {
  let frontier: PlayerState[] = [spawnState(level)];
  const seen = new Set<string>();
  let explored = 0;
  while (frontier.length > 0 && explored < maxStates) {
    const next: PlayerState[] = [];
    for (const s of frontier) {
      for (const m of MOVES) {
        const n = clone(s);
        for (let i = 0; i < FRAMES_PER_MOVE && !n.dead && !n.won; i++) step(level, n, m, opts);
        explored++;
        if (n.won) return { solved: true, ticks: n.tick, explored };
        if (n.dead) continue;
        const k = keyOf(n, level.movingPlatforms.length > 0);
        if (seen.has(k)) continue;
        seen.add(k);
        if (n.tick < maxTicks) next.push(n);
      }
    }
    frontier = next;
  }
  return { solved: false, ticks: 0, explored };
};
