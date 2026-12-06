// Balance check: a scripted "good player" plays full 180 s rounds against the bots. Prints kills per round.
// Usage: node --experimental-strip-types --no-warnings tools/botsim.mjs [rounds] [policy: hunt|camp|mixed]
import { createWorld, populate, reviveAt } from '../src/shared/snake/world.ts';
import { stepWorld, respawnPlayer, drainEvents } from '../src/shared/snake/step.ts';
import { think } from '../src/shared/snake/bots.ts';
import { getSnake } from '../src/shared/snake/world.ts';

const rounds = Number(process.argv[2] ?? 12);
const policy = process.argv[3] ?? 'mixed';
const opt = (name, fallback) => Number((process.argv.find((a) => a.startsWith(`--${name}=`)) ?? `--${name}=${fallback}`).split('=')[1]);
// --mass=N starts the player that big (a strong player who has already grown), --speed=1.3 is Turbo Day.
const startMass = opt('mass', 0);
const speed = opt('speed', 1);
const results = [];
for (let seed = 1; seed <= rounds; seed++) {
  const w = createWorld(seed * 7919);
  w.mods.speed = speed;
  populate(w, 'Tester');
  const p = getSnake(w, w.playerId);
  if (startMass > 0) { reviveAt(w, p, p.x, p.y, p.angle, startMass); p.peak = startMass; }
  // Drive the player with the bots' own brain, set to its most aggressive settings.
  p.skill = 1;
  p.personality = policy === 'camp' ? 'scavenger' : policy === 'hunt' ? 'ambusher' : seed % 2 ? 'ambusher' : 'hunter';
  let nextThink = 0;
  let deaths = 0;
  while (!w.round.over) {
    const me = getSnake(w, w.playerId);
    if (me.alive && policy === 'ram') {
      // A strong human farming kills: pick the nearest smaller snake and drive straight at its head, boosting and lunging.
      let prey = null;
      let pd = 1e9;
      for (const o of w.snakes) {
        if (o === me || !o.alive || o.mass * 1.25 > me.mass) continue;
        const d = Math.hypot(o.x - me.x, o.y - me.y);
        if (d < pd) { pd = d; prey = o; }
      }
      if (Math.hypot(me.x, me.y) > w.round.wallR - 200) me.aim = Math.atan2(-me.y, -me.x);
      else if (prey) {
        const lead = Math.min(0.6, pd / 600);
        me.aim = Math.atan2(prey.y + Math.sin(prey.angle) * 170 * lead - me.y, prey.x + Math.cos(prey.angle) * 170 * lead - me.x);
      }
      me.wantBoost = prey !== null && pd > 70 && me.mass > 60;
      me.wantLunge = prey !== null && pd < 160;
    } else if (me.alive && policy === 'coil') {
      // Circle in place and feed: a long body for bots to run into.
      me.aim = me.angle + 1;
      me.wantBoost = false;
      me.wantLunge = false;
    } else if (me.alive && w.tick >= nextThink) {
      think(w, me);
      nextThink = w.tick + 5;
    }
    stepWorld(w, { aim: me.aim, boost: me.wantBoost, lunge: me.wantLunge, turn: 0 });
    for (const e of drainEvents(w)) if (e.kind === 'death' && e.snakeId === w.playerId) deaths++;
    if (policy === 'ram' && (!me.alive || w.ghost)) {
      // An upper bound: this player cannot lose. Back at full size at once, so only farming speed is measured.
      w.ghost = null;
      const spot = { x: -me.x * 0.5, y: -me.y * 0.5 };
      reviveAt(w, me, spot.x, spot.y, Math.atan2(-spot.y, -spot.x), startMass || 400);
      me.protectedUntil = w.round.t + 2;
    } else if (!me.alive && !w.ghost && w.lives > 0) respawnPlayer(w);
  }
  const me = getSnake(w, w.playerId);
  results.push({ seed, kills: me.kills, snips: me.snips, peak: Math.round(me.peak), deaths });
}
const avg = (k) => (results.reduce((a, r) => a + r[k], 0) / results.length).toFixed(1);
console.log(results.map((r) => `${r.kills}k/${r.snips}s/${r.deaths}d`).join('  '));
console.log(`speed x${speed} mass ${startMass} policy ${policy}: avg kills ${avg('kills')}, snips ${avg('snips')}, deaths ${avg('deaths')}, peak ${avg('peak')}, max kills ${Math.max(...results.map((r) => r.kills))}`);
