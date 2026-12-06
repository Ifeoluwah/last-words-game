// Balance check: a scripted "good player" plays full 180 s rounds against the bots. Prints kills per round.
// Usage: node --experimental-strip-types --no-warnings tools/botsim.mjs [rounds] [policy: hunt|camp|mixed]
import { createWorld, populate } from '../src/shared/snake/world.ts';
import { stepWorld, respawnPlayer, drainEvents } from '../src/shared/snake/step.ts';
import { think } from '../src/shared/snake/bots.ts';
import { getSnake } from '../src/shared/snake/world.ts';

const rounds = Number(process.argv[2] ?? 12);
const policy = process.argv[3] ?? 'mixed';
const results = [];
for (let seed = 1; seed <= rounds; seed++) {
  const w = createWorld(seed * 7919);
  populate(w, 'Tester');
  const p = getSnake(w, w.playerId);
  // Drive the player with the bots' own brain, set to its most aggressive settings.
  p.skill = 1;
  p.personality = policy === 'camp' ? 'scavenger' : policy === 'hunt' ? 'ambusher' : seed % 2 ? 'ambusher' : 'hunter';
  let nextThink = 0;
  let deaths = 0;
  while (!w.round.over) {
    const me = getSnake(w, w.playerId);
    if (me.alive && policy === 'coil') {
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
    if (!me.alive && !w.ghost && w.lives > 0) respawnPlayer(w);
  }
  const me = getSnake(w, w.playerId);
  results.push({ seed, kills: me.kills, snips: me.snips, peak: Math.round(me.peak), deaths });
}
const avg = (k) => (results.reduce((a, r) => a + r[k], 0) / results.length).toFixed(1);
console.log(results.map((r) => `${r.kills}k/${r.snips}s/${r.deaths}d`).join('  '));
console.log(`policy ${policy}: avg kills ${avg('kills')}, snips ${avg('snips')}, deaths ${avg('deaths')}, peak ${avg('peak')}, max kills ${Math.max(...results.map((r) => r.kills))}`);
