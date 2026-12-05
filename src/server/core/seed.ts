import type { Cause, LevelConfig, StoredGrave } from '../../shared/types.ts';
import { CAUSES } from '../../shared/types.ts';
import { addGrave, newGraveId } from './graves.ts';
import type { Store } from './storeTypes.ts';
import { K } from './keys.ts';
import { rankScore } from '../../shared/ranking.ts';

const LINES = [
  'the spikes are fake',
  "DON'T trust the left door",
  'jump EARLY',
  'lol same',
  'TRUST ME',
  'skill issue',
  'this was a mistake',
  'jump late',
  'the door is real (it is not)',
  'tell my cat I tried',
  'go right',
  "it's a trap",
  'why did I listen',
];

const pick = <T>(list: readonly T[], r: number): T => list[Math.floor(r * list.length) % list.length] as T;

/** Testing aid for mods: fill a day with fake graves clustered into hotspots. Returns how many were made. */
export const seedGraves = async (store: Store, day: string, level: LevelConfig, count: number): Promise<number> => {
  const hotspots = [level.goal, ...level.spikes, ...level.fakeDoors].map((r) => ({
    x: r.x + r.w / 2,
    y: r.y + r.h,
  }));
  hotspots.push({ x: level.spawn.x, y: level.spawn.y });
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const h = pick(hotspots, Math.random());
    const x = Math.max(0, Math.min(level.width, Math.round(h.x + (Math.random() - 0.5) * 120)));
    const y = Math.max(0, Math.min(level.height, Math.round(h.y + (Math.random() - 0.5) * 24)));
    const score = Math.round((Math.random() - 0.45) * 24);
    const cause: Cause = pick(CAUSES, Math.random());
    const g: StoredGrave = {
      id: newGraveId(now + i),
      userId: `seed-${i}`,
      username: `ghost_${i}`,
      x,
      y,
      text: pick(LINES, Math.random()),
      score,
      createdAt: now - Math.floor(Math.random() * 3_600_000),
      cause,
    };
    await addGrave(store, day, g);
    await store.atomic([], [{ op: 'zAdd', key: K.graves(day), member: g.id, score: rankScore(g.createdAt, score) }]);
  }
  return count;
};

/** The seed action is a testing aid: it may only run on the dev subreddit. Case-insensitive, with or without r/. */
export const SEED_SUBREDDIT = 'LastWordsDev';
export const canSeed = (subreddit: string | undefined): boolean =>
  subreddit !== undefined && subreddit.replace(/^r\//i, '').toLowerCase() === SEED_SUBREDDIT.toLowerCase();
