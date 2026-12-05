import { isFiniteNumber, isRecord } from '../validate.ts';
import type { FogConfig, Gate, LevelConfig, MovingPlatform, Point, Rect } from '../types.ts';

const num = (o: Record<string, unknown>, k: string, where: string): number => {
  const v = o[k];
  if (!isFiniteNumber(v)) throw new Error(`${where}.${k} must be a number`);
  return v;
};

const str = (o: Record<string, unknown>, k: string, where: string): string => {
  const v = o[k];
  if (typeof v !== 'string' || v.length === 0) throw new Error(`${where}.${k} must be a string`);
  return v;
};

const rec = (v: unknown, where: string): Record<string, unknown> => {
  if (!isRecord(v)) throw new Error(`${where} must be an object`);
  return v;
};

const rect = (v: unknown, where: string): Rect => {
  const o = rec(v, where);
  const r = { x: num(o, 'x', where), y: num(o, 'y', where), w: num(o, 'w', where), h: num(o, 'h', where) };
  if (r.w <= 0 || r.h <= 0) throw new Error(`${where} must have positive size`);
  return r;
};

const list = <T>(v: unknown, where: string, f: (item: unknown, w: string) => T): T[] => {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Error(`${where} must be an array`);
  return v.map((item, i) => f(item, `${where}[${i}]`));
};

const moving = (v: unknown, where: string): MovingPlatform => {
  const o = rec(v, where);
  return { ...rect(v, where), toX: num(o, 'toX', where), toY: num(o, 'toY', where), speed: num(o, 'speed', where) };
};

const point = (v: unknown, where: string): Point => {
  const o = rec(v, where);
  return { x: num(o, 'x', where), y: num(o, 'y', where) };
};

const gate = (v: unknown, where: string): Gate => {
  const o = rec(v, where);
  return { ...rect(v, where), opensAtDeaths: num(o, 'opensAtDeaths', where) };
};

const fog = (v: unknown, where: string): FogConfig => {
  const o = rec(v, where);
  return {
    startY: num(o, 'startY', where),
    delay: num(o, 'delay', where),
    speed: num(o, 'speed', where),
    accel: num(o, 'accel', where),
    maxSpeed: num(o, 'maxSpeed', where),
  };
};

/** Validate unknown JSON into a LevelConfig. Throws with a readable path on error. */
export const parseLevel = (input: unknown): LevelConfig => {
  const o = rec(input, 'level');
  const level: LevelConfig = {
    id: str(o, 'id', 'level'),
    name: str(o, 'name', 'level'),
    width: num(o, 'width', 'level'),
    height: num(o, 'height', 'level'),
    tileSize: num(o, 'tileSize', 'level'),
    spawn: point(o.spawn, 'spawn'),
    goal: rect(o.goal, 'goal'),
    platforms: list(o.platforms, 'platforms', rect),
    spikes: list(o.spikes, 'spikes', rect),
    fakeSpikes: list(o.fakeSpikes, 'fakeSpikes', rect),
    movingPlatforms: list(o.movingPlatforms, 'movingPlatforms', moving),
    fakeDoors: list(o.fakeDoors, 'fakeDoors', rect),
  };
  if (o.gate !== undefined) level.gate = gate(o.gate, 'gate');
  if (o.fog !== undefined) level.fog = fog(o.fog, 'fog');
  if (o.edgeWalls !== undefined) {
    if (typeof o.edgeWalls !== 'boolean') throw new Error('level.edgeWalls must be a boolean');
    level.edgeWalls = o.edgeWalls;
  }
  if (o.chips !== undefined) {
    level.chips = list(o.chips, 'chips', (c, w) => {
      if (typeof c !== 'string') throw new Error(`${w} must be a string`);
      return c;
    });
  }
  return level;
};
