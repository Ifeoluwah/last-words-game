// Counts snips by personality in bot-only rounds. Usage: node --experimental-strip-types --no-warnings tools/count-snips.mjs [seeds]
import { stepWorld, drainEvents } from '../src/shared/snake/step.ts';
import { createWorld, populate } from '../src/shared/snake/world.ts';
const seeds = Number(process.argv[2] ?? 5);
const by = { scavenger: 0, ambusher: 0, hunter: 0 };
const count = { scavenger: 0, ambusher: 0, hunter: 0 };
let deaths = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const w = createWorld(seed * 31);
  populate(w, null);
  for (const s of w.snakes) if (s.personality) count[s.personality]++;
  for (let i = 0; i < 180 * 60; i++) {
    stepWorld(w);
    for (const e of drainEvents(w)) {
      if (e.kind === 'snip') by[w.snakes.find((s) => s.id === e.snakeId)?.personality ?? 'scavenger']++;
      if (e.kind === 'death') deaths++;
    }
  }
}
console.log('snips per snake per round:', Object.fromEntries(Object.keys(by).map((k) => [k, (by[k] / count[k]).toFixed(2)])), 'deaths per round', (deaths / seeds).toFixed(1));
