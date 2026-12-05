import { BOT_RESPAWN_SECONDS, HEAD_WIN_RATIO, LOOT_FRACTION } from './constants.ts';
import { bodyReach, headReach } from './hit.ts';
import { TUNING } from './tuning.ts';
import { ORB } from './types.ts';
import type { DeathCause, Snake, World } from './types.ts';
import { addOrb, isProtected } from './world.ts';

type Verdict = { killerId: number | null; cause: DeathCause };


/** ~75% of the dead snake's mass spills along its body as pulsing loot orbs. */
export const dropLoot = (w: World, s: Snake, owner?: number): number => {
  const total = s.mass * LOOT_FRACTION;
  const n = Math.max(4, Math.min(70, Math.round(total / 3)));
  const v = total / n;
  for (let i = 0; i < n; i++) {
    const k = Math.floor((i * (s.segCount - 1)) / Math.max(1, n - 1));
    const x = (s.segs[k * 2] ?? s.x) + w.rng.range(-s.r, s.r) * 0.6;
    const y = (s.segs[k * 2 + 1] ?? s.y) + w.rng.range(-s.r, s.r) * 0.6;
    addOrb(w, x, y, v, ORB.LOOT, owner);
  }
  return total;
};

export const killSnake = (w: World, s: Snake, killerId: number | null, cause: DeathCause): void => {
  if (!s.alive) return;
  s.alive = false;
  s.deaths++;
  s.respawnAt = w.round.t + BOT_RESPAWN_SECONDS;
  const isPlayer = s.id === w.playerId;
  const total = dropLoot(w, s, isPlayer ? s.id : undefined);
  if (isPlayer) {
    // You become a fast ghost: collect enough of your own orbs in time and you come back.
    w.ghost = {
      snakeId: s.id,
      x: s.x,
      y: s.y,
      angle: s.angle,
      aim: s.angle,
      left: TUNING.reclaim.seconds,
      total,
      need: total * TUNING.reclaim.orbFraction,
      got: 0,
      mass: s.mass,
      killerId,
      cause,
    };
  }
  w.events.push({ kind: 'death', snakeId: s.id, killerId, cause, x: s.x, y: s.y, mass: s.mass });
  const killer = killerId === null ? undefined : w.snakes.find((o) => o.id === killerId);
  if (killer && killer.id !== s.id) killer.kills++;
};

/** Walls, head-to-head and head-to-body. Everyone is judged on the same positions, then deaths are applied together. */
export const resolveCombat = (w: World): void => {
  const verdicts = new Map<number, Verdict>();
  const alive = w.snakes.filter((s) => s.alive);

  for (const s of alive) {
    if (!isProtected(w, s) && Math.hypot(s.x, s.y) + headReach(s) > w.round.wallR) verdicts.set(s.id, { killerId: null, cause: 'wall' });
  }

  for (let i = 0; i < alive.length; i++) {
    const a = alive[i];
    if (!a) continue;
    for (let j = i + 1; j < alive.length; j++) {
      const b = alive[j];
      if (!b || Math.hypot(a.x - b.x, a.y - b.y) > headReach(a) + headReach(b)) continue;
      // A freshly spawned or revived snake passes through everything and cannot hurt anyone.
      if (isProtected(w, a) || isProtected(w, b)) continue;
      const aSafe = isProtected(w, a);
      const bSafe = isProtected(w, b);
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

  for (const a of alive) {
    if (verdicts.has(a.id) || isProtected(w, a)) continue;
    for (const b of alive) {
      if (b === a || isProtected(w, b)) continue;
      const reach = headReach(a) + bodyReach(b);
      const reach2 = reach * reach;
      let hit = false;
      for (let k = 1; k < b.segCount; k++) {
        const dx = (b.segs[k * 2] ?? 0) - a.x;
        const dy = (b.segs[k * 2 + 1] ?? 0) - a.y;
        if (dx * dx + dy * dy < reach2) {
          hit = true;
          break;
        }
      }
      if (hit) {
        verdicts.set(a.id, { killerId: b.id, cause: 'body' });
        break;
      }
    }
  }

  for (const [id, v] of verdicts) {
    const s = alive.find((o) => o.id === id);
    if (s) killSnake(w, s, v.killerId, v.cause);
  }
};
