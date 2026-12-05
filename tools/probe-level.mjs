// Debug aid: how far does the level-solving bot get? Usage: node --experimental-strip-types tools/probe-level.mjs <levelIndex>
import { LEVELS } from '../src/shared/levels/index.ts';
import { spawnState, step } from '../src/shared/sim/step.ts';

const level = LEVELS[Number(process.argv[2] ?? 0)];
const opts = { modifier: null, gateOpen: true };
const moves = [];
for (const left of [false, true]) for (const right of [false, true]) { if (left && right) continue; for (const jump of [false, true]) moves.push({ left, right, jump }); }
let frontier = [spawnState(level)];
const seen = new Set();
let best = { x: 0, y: 9999 };
for (let layer = 0; layer < 400 && frontier.length; layer++) {
  const next = [];
  for (const s of frontier) for (const m of moves) {
    const n = { ...s };
    for (let i = 0; i < 6 && !n.dead && !n.won; i++) step(level, n, m, opts);
    if (n.won) { console.log('WON at tick', n.tick); process.exit(0); }
    if (n.dead) continue;
    const k = [Math.round(n.x / 4), Math.round(n.y / 4), Math.round(n.vx / 70), Math.round(n.vy / 120), n.onGround, n.jumpHeld, Math.floor(n.tick / 6) % 200].join();
    if (seen.has(k)) continue;
    seen.add(k);
    if (n.x > best.x) best = { x: Math.round(n.x), y: Math.round(n.y), tick: n.tick };
    next.push(n);
  }
  frontier = next.length > 6000 ? next.sort((a, b) => b.x - a.x).slice(0, 6000) : next;
}
console.log('not solved; furthest', best, 'level', level.name);
