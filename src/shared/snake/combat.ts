import { BOT_RESPAWN_SECONDS, HEAD_WIN_RATIO, LOOT_FRACTION, START_MASS } from './constants.ts';
import { bodyReach, headReach, tailStart } from './hit.ts';
import { endPower, hasBlade } from './powerups.ts';
import { isRaidBoss } from './raid.ts';
import { passesThroughBodies } from './shield.ts';
import { TUNING } from './tuning.ts';
import { ORB } from './types.ts';
import type { DeathCause, Snake, World } from './types.ts';
import { addOrb, clampMass, isProtected, refreshBody } from './world.ts';

type Verdict = { killerId: number | null; cause: DeathCause };

/**
 * ~75% of the dead snake's mass spills along its body as pulsing loot orbs: gold, and worth more, if the Apex Blade
 * sliced it (TUNING.blade.lootMul) or it was the Raid Boss (TUNING.raidBoss.lootMul).
 */
export const dropLoot = (w: World, s: Snake, owner?: number, sliced = false): number => {
  const boss = isRaidBoss(s);
  const total = s.mass * LOOT_FRACTION * (sliced ? TUNING.blade.lootMul : 1) * (boss ? TUNING.raidBoss.lootMul : 1);
  const n = Math.max(4, Math.min(70, Math.round(total / 3)));
  const v = total / n;
  for (let i = 0; i < n; i++) {
    const k = Math.floor((i * (s.segCount - 1)) / Math.max(1, n - 1));
    const x = (s.segs[k * 2] ?? s.x) + w.rng.range(-s.r, s.r) * 0.6;
    const y = (s.segs[k * 2 + 1] ?? s.y) + w.rng.range(-s.r, s.r) * 0.6;
    addOrb(w, x, y, v, ORB.LOOT, owner);
    const o = w.orbs[w.orbs.length - 1];
    if ((sliced || boss) && o) o.gold = true;
  }
  return total;
};

/**
 * Second Wind: in Sudden Death the player's crash spends a life instead of killing, if that leaves at least one. They
 * stay where they are at massFraction of their length, phasing (the shield's rules and look) for phaseSeconds. Their
 * peak, and so their score, is untouched. Returns true if it caught the crash.
 */
const secondWind = (w: World, s: Snake): boolean => {
  const SW = TUNING.secondWind;
  if (s.id !== w.playerId || !w.round.suddenDeath || w.forgiving || w.lives < SW.minLives) return false;
  w.lives -= 1;
  s.mass = Math.max(START_MASS, s.mass * SW.massFraction);
  if (s.shieldLeft < SW.phaseSeconds) {
    s.shieldLeft = SW.phaseSeconds;
    s.shieldTotal = SW.phaseSeconds;
  }
  s.shieldGraceLeft = 0;
  s.boosting = false;
  refreshBody(s);
  w.events.push({ kind: 'second-wind', snakeId: s.id, lives: w.lives, x: s.x, y: s.y });
  return true;
};

export const killSnake = (w: World, s: Snake, killerId: number | null, cause: DeathCause, byName?: string): void => {
  if (!s.alive) return;
  if (secondWind(w, s)) return;
  s.alive = false;
  // A ghost snake that is killed stays dead for the rest of the round.
  if (s.replay) s.replay.slain = true;
  s.deaths++;
  s.respawnAt = w.round.t + BOT_RESPAWN_SECONDS;
  const isPlayer = s.id === w.playerId;
  // The magnet and blade end the moment you die, before the ghost reclaim starts.
  endPower(w, s, 'magnet');
  endPower(w, s, 'blade');
  const total = dropLoot(w, s, isPlayer ? s.id : undefined, cause === 'slice');
  if (isPlayer) {
    // You become a fast ghost: collect enough of your own orbs in time and you come back.
    w.ghost = {
      snakeId: s.id,
      x: s.x,
      y: s.y,
      angle: s.angle,
      aim: s.angle,
      left: TUNING.reclaim.seconds,
      hold: false,
      total,
      need: total * TUNING.reclaim.orbFraction,
      got: 0,
      mass: s.mass,
      killerId,
      cause,
    };
  }
  w.events.push({ kind: 'death', snakeId: s.id, killerId, cause, x: s.x, y: s.y, mass: s.mass, ...(byName ? { byName } : {}) });
  const killer = killerId === null ? undefined : w.snakes.find((o) => o.id === killerId);
  if (killer && killer.id !== s.id) killer.kills++;
};

/** What `a`'s head is touching of `b`: a deadly body part, the snippable tail, or nothing. */
const touches = (a: Snake, b: Snake, now: number): 'none' | 'tail' | 'body' => {
  const reach = headReach(a) + bodyReach(b);
  const reach2 = reach * reach;
  const from = tailStart(b);
  let tail = false;
  for (let k = 1; k < b.segCount; k++) {
    const dx = (b.segs[k * 2] ?? 0) - a.x;
    const dy = (b.segs[k * 2 + 1] ?? 0) - a.y;
    if (dx * dx + dy * dy >= reach2) continue;
    // A tail that was just cut is harmless for a moment, so one bite is one snip.
    if (k >= from) tail = tail || now >= b.snipImmuneUntil;
    else return 'body';
  }
  return tail ? 'tail' : 'none';
};

/** Bite a tail: the victim loses 15% of its mass to the biter, cannot boost for a moment, and its tail is shortened. */
const snip = (w: World, biter: Snake, victim: Snake): void => {
  const amount = Math.min(victim.mass * TUNING.snip.steal, victim.mass - TUNING.snip.minMass);
  if (amount <= 0) return;
  victim.mass -= amount;
  biter.mass = clampMass(biter.mass + amount);
  biter.peak = Math.max(biter.peak, biter.mass);
  biter.snips++;
  victim.boostBlockedUntil = w.round.t + TUNING.snip.boostBlockSeconds;
  victim.snipImmuneUntil = w.round.t + TUNING.snip.immuneSeconds;
  victim.boosting = false;
  w.events.push({ kind: 'snip', snakeId: biter.id, victimId: victim.id, x: biter.x, y: biter.y, amount });
};
/**
 * A live player bit your tail: their client already counted the steal, so here you only lose it (15%), cannot boost for a
 * moment and your new tail is safe. Does nothing if you are protected or your tail is still immune.
 */
export const takeSnip = (w: World, victim: Snake, biter: Snake): void => {
  if (!victim.alive || isProtected(w, victim) || w.round.t < victim.snipImmuneUntil || partners(w, victim, biter)) return;
  const amount = Math.min(victim.mass * TUNING.snip.steal, victim.mass - TUNING.snip.minMass);
  if (amount <= 0) return;
  victim.mass -= amount;
  victim.boostBlockedUntil = w.round.t + TUNING.snip.boostBlockSeconds;
  victim.snipImmuneUntil = w.round.t + TUNING.snip.immuneSeconds;
  victim.boosting = false;
  w.events.push({ kind: 'snip', snakeId: biter.id, victimId: victim.id, x: victim.x, y: victim.y, amount });
};

/** Co-op partners: the player and a live snake in a co-op friend match never touch (no friendly fire, no snips). */
const partners = (w: World, a: Snake, b: Snake): boolean => w.coop && ((a.kind === 'player' && b.kind === 'live') || (a.kind === 'live' && b.kind === 'player'));

/** Walls, head-to-head and head-to-body. Everyone is judged on the same positions, then deaths are applied together. */
export const resolveCombat = (w: World): void => {
  const verdicts = new Map<number, Verdict>();
  const alive = w.snakes.filter((s) => s.alive);

  for (const s of alive) {
    // The wall only kills once the head is far enough over its line (TUNING.collision.wallEdge: by default its centre).
    if (!isProtected(w, s) && Math.hypot(s.x, s.y) + headReach(s) * TUNING.collision.wallEdge > w.round.wallR) verdicts.set(s.id, { killerId: null, cause: 'wall' });
  }

  for (let i = 0; i < alive.length; i++) {
    const a = alive[i];
    if (!a) continue;
    for (let j = i + 1; j < alive.length; j++) {
      const b = alive[j];
      if (!b || partners(w, a, b) || Math.hypot(a.x - b.x, a.y - b.y) > headReach(a) + headReach(b)) continue;
      // A freshly spawned or revived snake passes through everything and cannot hurt anyone; so does a shielded one (both ways).
      if (isProtected(w, a) || isProtected(w, b) || passesThroughBodies(a) || passesThroughBodies(b)) continue;
      const aSafe = isProtected(w, a);
      const bSafe = isProtected(w, b);
      // The Apex Blade wins any head-to-head (a shielded snake was let through above). Two blades: the usual rules.
      if (hasBlade(a) !== hasBlade(b)) {
        const [win, lose] = hasBlade(a) ? [a, b] : [b, a];
        verdicts.set(lose.id, { killerId: win.id, cause: 'slice' });
        continue;
      }
      if (a.mass >= b.mass * HEAD_WIN_RATIO) {
        if (!bSafe) verdicts.set(b.id, { killerId: a.id, cause: 'head' });
      } else if (b.mass >= a.mass * HEAD_WIN_RATIO) {
        if (!aSafe) verdicts.set(a.id, { killerId: b.id, cause: 'head' });
      } else {
        if (!aSafe) verdicts.set(a.id, { killerId: b.id, cause: 'head' });
        if (!bSafe) verdicts.set(b.id, { killerId: a.id, cause: 'head' });
      }
    }
  }

  const snips: { biter: Snake; victim: Snake }[] = [];
  for (const a of alive) {
    // A live snake decides for itself whether it hit something. A shielded snake (or one still sliding out of a body
    // in its grace) phases through bodies, but can still snip a tail it reaches.
    if (a.kind === 'live' || verdicts.has(a.id) || isProtected(w, a)) continue;
    let tail: Snake | null = null;
    for (const b of alive) {
      if (b === a || isProtected(w, b) || partners(w, a, b)) continue;
      const kind = touches(a, b, w.round.t);
      // The Apex Blade cuts through any body (tail included) that is not shielded: that snake dies, the blade lives on.
      if (kind !== 'none' && hasBlade(a) && !passesThroughBodies(b)) {
        if (!verdicts.has(b.id)) verdicts.set(b.id, { killerId: a.id, cause: 'slice' });
        continue;
      }
      if (kind === 'body') {
        if (!passesThroughBodies(a) && !passesThroughBodies(b)) {
          verdicts.set(a.id, { killerId: b.id, cause: 'body' });
          tail = null;
          break;
        }
        continue;
      }
      if (kind === 'tail' && !tail) tail = b;
    }
    if (tail) snips.push({ biter: a, victim: tail });
  }
  for (const [id, v] of verdicts) {
    const s = alive.find((o) => o.id === id);
    // Only a live snake's own client can kill it.
    // The tutorial arena is forgiving: the human is never killed there.
    if (s && s.kind !== 'live' && !(w.forgiving && s.kind === 'player')) killSnake(w, s, v.killerId, v.cause);
  }
  for (const { biter, victim } of snips) if (biter.alive && victim.alive) snip(w, biter, victim);
};