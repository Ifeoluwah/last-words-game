// How often do bots die on their own? Bots-only rounds: deaths per round, by cause.
// Usage: node --experimental-strip-types --no-warnings tools/botdeaths.mjs [rounds] [--detail]
import { createWorld, populate } from '../src/shared/snake/world.ts';
import { stepWorld, drainEvents } from '../src/shared/snake/step.ts';
import { clearDistance } from '../src/shared/snake/botSteer.ts';

const rounds = Number(process.argv[2] ?? 6);
const detail = process.argv.includes('--detail');
const speed = Number((process.argv.find((a) => a.startsWith('--speed=')) ?? '--speed=1').slice(8));
const cause = { body: 0, head: 0, wall: 0 };
const by = {};
let deaths = 0;
let shown = 0;
const bucket = new Array(12).fill(0);
const hist = new Map();
for (let seed = 1; seed <= rounds; seed++) {
  const w = createWorld(seed * 104729);
  w.mods.speed = speed;
  populate(w, null);
  while (!w.round.over) {
    if (detail && w.tick % 6 === 0) for (const s of w.snakes) if (s.alive && s.kind === 'bot') { const h = hist.get(s.id) ?? []; h.push(clearDistance(w, s, s.aim, 200, s.boosting ? 1.7 : 1, s.boosting ? 0.85 : 1)); if (h.length > 12) h.shift(); hist.set(s.id, h); }
    stepWorld(w);
    for (const e of drainEvents(w)) {
      if (e.kind !== 'death') continue;
      deaths++;
      bucket[Math.min(11, Math.floor(w.round.t / 15))]++;
      cause[e.cause]++;
      const v = w.snakes.find((x) => x.id === e.snakeId);
      if (!v || e.cause !== 'body') continue;
      const k = (v.personality ?? '?') + (v.lungeT > 0 ? '+lunge' : v.boosting ? '+boost' : '');
      by[k] = (by[k] ?? 0) + 1;
      if (detail && shown < 16) {
        shown++;
        const killer = w.snakes.find((x) => x.id === e.killerId);
        const near = killer ? `${killer.personality} mass ${killer.mass.toFixed(0)} headDist ${Math.hypot(killer.x - v.x, killer.y - v.y).toFixed(0)}` : 'none';
        console.log(`t=${w.round.t.toFixed(1)} ${v.personality} skill=${v.skill.toFixed(2)} mass=${v.mass.toFixed(0)} age=${(w.round.t - v.spawnedAt).toFixed(1)} clear(0.1s steps, newest last)=${(hist.get(v.id) ?? []).join(',')} turnErr=${Math.abs(v.angle - v.aim).toFixed(2)} killer=${near}`);
      }
    }
  }
}
const per = (n) => (n / rounds).toFixed(1);
console.log(`speed x${speed}, bots only, ${rounds} rounds: ${per(deaths)} deaths per round (body ${per(cause.body)}, head ${per(cause.head)}, wall ${per(cause.wall)})`);
console.log('body deaths by kind:', JSON.stringify(by));
console.log('deaths per 15 s of the round (avg per round):', bucket.map((n) => (n / rounds).toFixed(1)).join(' '));
