// Debug aid: watch a ghost reclaim attempt tick by tick.
import { stepWorld, drainEvents } from '../src/shared/snake/step.ts';
import { killSnake } from '../src/shared/snake/combat.ts';
import { Trail } from '../src/shared/snake/trail.ts';
import { addSnake, createWorld, refreshBody } from '../src/shared/snake/world.ts';
import { lengthFor } from '../src/shared/snake/constants.ts';

const w = createWorld(7);
w.mods.ambientOrbs = 0;
const me = addSnake(w, 'player', 'me', null, 1);
Object.assign(me, { x: 0, y: 0, angle: 0, aim: 0, mass: 60, peak: 60, spawnedAt: -100 });
me.trail = new Trail(0, 0, 0, lengthFor(60));
refreshBody(me);
w.playerId = me.id;
killSnake(w, me, null, 'wall');
console.log('ghost', w.ghost && { need: w.ghost.need, total: w.ghost.total }, 'owned orbs', w.orbs.filter((o) => o.owner === me.id).length);
const xs = w.orbs.map((o) => Math.round(o.x));
console.log('orb x range', Math.min(...xs), Math.max(...xs));
for (let i = 0; i < 300 && w.ghost; i++) {
  stepWorld(w, { aim: Math.PI, boost: false, lunge: false });
  if (i % 20 === 0) console.log(i, w.ghost && `${w.ghost.x.toFixed(0)},${w.ghost.y.toFixed(0)} got ${w.ghost.got.toFixed(1)} left ${w.ghost.left.toFixed(2)}`);
  for (const e of drainEvents(w)) console.log('event', i, e.kind);
}
console.log('alive', me.alive, 'mass', me.mass.toFixed(1), 'ghost', w.ghost);
