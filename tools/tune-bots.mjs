// How dangerous are the bots? A scripted "new player" plays rounds; we report how long it survives.
// Usage: node --experimental-strip-types --no-warnings tools/tune-bots.mjs [seeds] [maxSeconds] [style]
//   style: novice (chases orbs, only avoids the wall) | careful (also dodges bodies) | idle
import { stepWorld, drainEvents } from '../src/shared/snake/step.ts';
import { createWorld, populate, getSnake } from '../src/shared/snake/world.ts';
import { think } from '../src/shared/snake/bots.ts';
import { DT } from '../src/shared/snake/constants.ts';

const seeds = Number(process.argv[2] ?? 12);
const maxSeconds = Number(process.argv[3] ?? 90);
const style = process.argv[4] ?? 'novice';

const novice = (w, p) => {
  let best = null;
  let bestD = 420;
  for (const o of w.orbs) {
    const d = Math.hypot(o.x - p.x, o.y - p.y) / (o.kind === 2 ? 1.6 : 1);
    if (d < bestD) { bestD = d; best = o; }
  }
  let aim = best ? Math.atan2(best.y - p.y, best.x - p.x) : p.angle;
  if (Math.hypot(p.x, p.y) > w.round.wallR - 140) aim = Math.atan2(-p.y, -p.x);
  return { aim, boost: false, lunge: false };
};

const careful = (w, p) => {
  think(w, p); // reuse a middling bot brain
  return { aim: p.aim, boost: false, lunge: false };
};

const lifetimes = [];
const causes = { body: 0, head: 0, wall: 0, survived: 0 };
const botKills = [];
for (let seed = 1; seed <= seeds; seed++) {
  const w = createWorld(seed * 977);
  populate(w, 'tester');
  const p = getSnake(w, w.playerId);
  if (!p) continue;
  p.skill = 0.6;
  let died = false;
  for (let i = 0; i < maxSeconds / DT && !died; i++) {
    const input = style === 'idle' ? { aim: p.angle, boost: false, lunge: false } : style === 'careful' ? careful(w, p) : novice(w, p);
    stepWorld(w, input);
    for (const e of drainEvents(w)) {
      if (e.kind === 'death' && e.snakeId === p.id) { died = true; lifetimes.push(w.round.t); causes[e.cause]++; }
    }
  }
  if (!died) { lifetimes.push(maxSeconds); causes.survived++; }
  botKills.push(w.snakes.filter((s) => s.kind === 'bot').reduce((n, s) => n + s.deaths, 0));
}
lifetimes.sort((a, b) => a - b);
const pct = (q) => lifetimes[Math.min(lifetimes.length - 1, Math.floor(q * lifetimes.length))]?.toFixed(1);
console.log(`${style}: seeds=${seeds} median=${pct(0.5)}s p25=${pct(0.25)}s p75=${pct(0.75)}s min=${pct(0)}s max=${pct(0.999)}s`);
console.log('causes', JSON.stringify(causes), 'bot deaths per round (avg)', (botKills.reduce((a, b) => a + b, 0) / botKills.length).toFixed(1));
