import level001 from './level-001.json' with { type: 'json' };
import level002 from './level-002.json' with { type: 'json' };
import level003 from './level-003.json' with { type: 'json' };
import level004 from './level-004.json' with { type: 'json' };
import { parseLevel } from './schema.ts';
import type { LevelConfig } from '../types.ts';

/** Level rotation order. To add a level: create the JSON, import it, append it here. */
export const LEVELS: readonly LevelConfig[] = [level001, level002, level003, level004].map(parseLevel);

export const levelAt = (index: number): LevelConfig => {
  const level = LEVELS[index % LEVELS.length];
  if (!level) throw new Error('No levels defined');
  return level;
};
