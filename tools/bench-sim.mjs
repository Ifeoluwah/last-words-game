// Time the simulation and show where it spends it.
// Usage: node --experimental-strip-types --no-warnings --cpu-prof --cpu-prof-dir=tmp-prof tools/bench-sim.mjs [ticks]
// Then:  node tools/top-profile.mjs tmp-prof
import { stepWorld } from '../src/shared/snake/step.ts';
import { createWorld, populate } from '../src/shared/snake/world.ts';

const ticks = Number(process.argv[2] ?? 7200);
const w = createWorld(99);
populate(w, null);
for (let i = 0; i < 600; i++) stepWorld(w); // warm up and let snakes grow a little
const t0 = performance.now();
let worst = 0;
for (let i = 0; i < ticks; i++) {
  const a = performance.now();
  stepWorld(w);
  worst = Math.max(worst, performance.now() - a);
}
const per = (performance.now() - t0) / ticks;
const segs = w.snakes.reduce((n, s) => n + s.segCount, 0);
console.log(`${per.toFixed(3)} ms/tick  worst ${worst.toFixed(2)} ms  snakes ${w.snakes.length}  segments ${segs}  orbs ${w.orbs.length}`);
