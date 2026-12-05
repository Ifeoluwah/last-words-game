import level001 from './level-001.json' with { type: 'json' };
import { parseLevel } from './schema.ts';
import type { LevelConfig } from '../types.ts';

/** Level rotation order. To add a level: create the JSON, import it, append it here. */
export const LEVELS: readonly LevelConfig[] = [level001].map(parseLevel);

export const levelAt = (index: number): LevelConfig => {
  const level = LEVELS[index % LEVELS.length];
  if (!level) throw new Error('No levels defined');
  return level;
};
