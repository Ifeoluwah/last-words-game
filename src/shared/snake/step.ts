import { think, thinkInterval } from './bots.ts';
import { driveDummy } from './dummy.ts';
import { stepLive } from './liveWorld.ts';
import { stepReplay } from './replayStep.ts';
import { resolveCombat } from './combat.ts';
import { updateGhost } from './ghost.ts';
import { hasMagnet, stepPowerups } from './powerups.ts';
import { stepShield } from './shield.ts';
import { TUNING } from './tuning.ts';
import { angleDiff, wrapAngle, inHotZone } from './geom.ts';
import {
  ARENA_R,
  BASE_SPEED,
  BOOST_DRAIN,
  BOOST_MUL,
  BOOST_TURN_MUL,
  DT,
  HOT_DURATION,
  HOT_MULTIPLIER,
  HOT_RADIUS,
  HOT_STARTS,
  LUNGE_COOLDOWN,
  LUNGE_COST,
  LUNGE_MUL,
  LUNGE_TIME,
  LUNGE_TURN_MUL,
  MAGNET_RADIUS,
  MAGNET_SPEED,
  ORB_MAGNET_RADIUS,
  ORB_MAGNET_SPEED,
  ORB_REACH,
  START_MASS,
  SUDDEN_DEATH_SECONDS,
  TURN_RATE,
  WALL_MIN_FRACTION,
  lengthFor,
} from './constants.ts';
import { ORB } from './types.ts';
import type { GameEvent, Orb, PlayerInput, Snake, World } from './types.ts';
import { addOrb, clampMass, getSnake, othersMayReturn, refreshBody, respawn, spawnAmbient } from './world.ts';

const updateRound = (w: World): void => {
  const r = w.round;
  r.t = w.tick * DT;
  const total = w.mods.roundSeconds;
  const sdStart = Math.max(0, total - SUDDEN_DEATH_SECONDS);
  r.suddenDeath = r.t >= sdStart;
  r.wallR = r.suddenDeath ? ARENA_R * (1 - (1 - WALL_MIN_FRACTION) * Math.min(1, (r.t - sdStart) / Math.min(SUDDEN_DEATH_SECONDS, total))) : ARENA_R;

  if (r.hot && r.t >= r.hot.endsAt) {
    r.hot = null;
    w.events.push({ kind: 'hot', on: false });
  }
  const start = HOT_STARTS[r.hotIndex];
  if (!r.hot && start !== undefined && r.t >= start) {
    const a = w.rng.range(0, Math.PI * 2);
    const d = Math.sqrt(w.rng.next()) * ARENA_R * 0.55;
    const radius = HOT_RADIUS * w.mods.hotRadius;
    r.hot = { x: Math.cos(a) * d, y: Math.sin(a) * d, r: radius, endsAt: r.t + HOT_DURATION };
    r.hotIndex++;
    for (let i = 0; i < 26; i++) {
      const oa = w.rng.range(0, Math.PI * 2);
      const od = Math.sqrt(w.rng.next()) * radius * 0.9;
      addOrb(w, r.hot.x + Math.cos(oa) * od, r.hot.y + Math.sin(oa) * od, 1.5, ORB.AMBIENT);
    }
    w.events.push({ kind: 'hot', on: true });
  }
};

const control = (w: World, s: Snake, input: PlayerInput | undefined): void => {
  if (s.kind === 'player') {
    if (!input) return;
    if (input.aim !== undefined) s.aim = input.aim;
    else if (input.turn) s.aim = s.angle + input.turn * 1.2;
    s.wantBoost = input.boost;
    s.wantLunge = input.lunge;
  } else if (s.kind === 'bot' && s.dummy) {
    driveDummy(w, s);
  } else if (s.kind === 'bot' && w.tick >= s.thinkAt) {
    think(w, s);
    s.thinkAt = w.tick + thinkInterval(s);
  }
};

const move = (w: World, s: Snake): void => {
  s.lungeCd = Math.max(0, s.lungeCd - DT);
  if (s.wantLunge && s.lungeCd === 0 && s.lungeT <= 0 && s.mass >= START_MASS + LUNGE_COST) {
    s.lungeT = LUNGE_TIME;
    s.lungeCd = LUNGE_COOLDOWN;
    s.mass -= LUNGE_COST;
    const tx = s.segs[(s.segCount - 1) * 2] ?? s.x;
    const ty = s.segs[(s.segCount - 1) * 2 + 1] ?? s.y;
    for (let i = 0; i < LUNGE_COST; i++) addOrb(w, tx + w.rng.range(-8, 8), ty + w.rng.range(-8, 8), 1, ORB.AMBIENT);
    w.events.push({ kind: 'lunge', snakeId: s.id });
  }
  s.wantLunge = false;
  const lunging = s.lungeT > 0;
  s.lungeT = Math.max(0, s.lungeT - DT);
  s.boosting = s.wantBoost && !lunging && s.mass > START_MASS + 0.3 && w.round.t >= s.boostBlockedUntil;

  const rate = TURN_RATE * (lunging ? LUNGE_TURN_MUL : s.boosting ? BOOST_TURN_MUL : 1) * DT;
  s.angle = wrapAngle(s.angle + Math.max(-rate, Math.min(rate, angleDiff(s.angle, s.aim))));

  if (s.boosting) {
    const drain = BOOST_DRAIN * DT;
    s.mass -= drain;
    s.dropAcc += drain;
    while (s.dropAcc >= 1) {
      s.dropAcc -= 1;
      const tx = s.segs[(s.segCount - 1) * 2] ?? s.x;
      const ty = s.segs[(s.segCount - 1) * 2 + 1] ?? s.y;
      // A boost drop is ordinary food: same look, same rules.
      addOrb(w, tx, ty, 1, ORB.AMBIENT);
    }
  }

  const speed = BASE_SPEED * w.mods.speed * (s.dummy?.speed ?? 1) * (lunging ? LUNGE_MUL : s.boosting ? BOOST_MUL : 1);
  s.x += Math.cos(s.angle) * speed * DT;
  s.y += Math.sin(s.angle) * speed * DT;
  // The tutorial arena never lets you out: at the wall you are turned back toward the middle.
  if (w.forgiving && s.kind === 'player') {
    const limit = w.round.wallR - s.r * 2 - 6;
    const d = Math.hypot(s.x, s.y);
    if (d > limit) {
      s.x *= limit / d;
      s.y *= limit / d;
      s.aim = Math.atan2(-s.y, -s.x);
    }
  }
  s.trail.push(s.x, s.y);
  s.trail.trim(lengthFor(s.mass) + 24);
  refreshBody(s);
};

/** The Magnet: food and loot near the player's head glide into it. Never a dead player's own reclaim orbs. */
const magnetPull = (o: Orb, me: Snake): boolean => {
  if (o.owner !== undefined) return false;
  const M = TUNING.magnet;
  const dx = me.x - o.x;
  const dy = me.y - o.y;
  const d = Math.hypot(dx, dy);
  if (d >= M.radius || d < 0.001) return false;
  const step = Math.min(d, (M.pullSpeed + M.pullBoost * (1 - d / M.radius)) * DT);
  o.x += (dx / d) * step;
  o.y += (dy / d) * step;
  return true;
};

/**
 * Orbs curve toward nearby heads (loot hard, others gently), or into the player's head while the Magnet runs; every orb
 * touched by a head is eaten (2x inside a hot zone).
 */
const collectOrbs = (w: World): void => {
  const heads = w.snakes.filter((s) => s.alive);
  const me = heads.find((s) => s.id === w.playerId);
  const magnet = me && hasMagnet(me) ? me : null;
  for (let i = w.orbs.length - 1; i >= 0; i--) {
    const o = w.orbs[i];
    if (!o) continue;
    const loot = o.kind === ORB.LOOT;
    let eater: Snake | null = null;
    let nearest: Snake | null = null;
    let nearest2 = Infinity;
    for (const s of heads) {
      const dx = s.x - o.x;
      const dy = s.y - o.y;
      const d2 = dx * dx + dy * dy;
      const reach = s.r + ORB_REACH + (loot ? 5 : 0);
      if (d2 < reach * reach) {
        eater = s;
        break;
      }
      if (d2 < nearest2) {
        nearest2 = d2;
        nearest = s;
      }
    }
    if (!eater) {
      if (magnet && magnetPull(o, magnet)) continue;
      if (nearest) {
        const d = Math.sqrt(nearest2);
        const reach = loot ? MAGNET_RADIUS : nearest.r + ORB_MAGNET_RADIUS;
        if (d < reach && d > 0.001) {
          // Loot is pulled hard; ordinary orbs drift in, faster the closer the head gets.
          const pull = loot ? MAGNET_SPEED : 20 + ORB_MAGNET_SPEED * (1 - d / reach);
          o.x += ((nearest.x - o.x) / d) * pull * DT;
          o.y += ((nearest.y - o.y) / d) * pull * DT;
        }
      }
      continue;
    }
    const v = o.v * (inHotZone(w, o.x, o.y) ? HOT_MULTIPLIER : 1);
    eater.mass = clampMass(eater.mass + v);
    eater.peak = Math.max(eater.peak, eater.mass);
    const last = w.orbs.pop();
    if (last && last !== o) w.orbs[i] = last;
    if (eater.id === w.playerId) w.events.push({ kind: 'eat', snakeId: eater.id, x: o.x, y: o.y, v });
  }
};

const maintainOrbs = (w: World): void => {
  if (w.tick % 6 !== 0) return;
  let ambient = 0;
  for (let i = w.orbs.length - 1; i >= 0; i--) {
    const o = w.orbs[i];
    if (!o) continue;
    if (o.kind === ORB.AMBIENT) ambient++;
  }
  for (let n = Math.min(4, w.mods.ambientOrbs - ambient); n > 0; n--) spawnAmbient(w);
};

/** Advance the whole arena by one fixed 60 Hz tick. */
export const stepWorld = (w: World, input?: PlayerInput): void => {
  if (w.round.over) return;
  w.tick++;
  updateRound(w);
  for (const s of w.snakes) {
    if (s.replay) {
      if (!s.retired) stepReplay(w, s);
      continue;
    }
    if (s.live) {
      stepLive(w, s);
      continue;
    }
    if (!s.alive) {
      if (s.kind === 'bot' && !s.retired && w.round.t >= s.respawnAt && othersMayReturn(w)) respawn(w, s);
      continue;
    }
    control(w, s, input);
    move(w, s);
  }
  collectOrbs(w);
  stepShield(w);
  stepPowerups(w);
  resolveCombat(w);
  updateGhost(w, input);
  maintainOrbs(w);
  if (w.round.t >= w.mods.roundSeconds) {
    w.round.over = true;
    w.events.push({ kind: 'round-end' });
  }
};

/** Take and clear the events raised since the last call. */
export const drainEvents = (w: World): GameEvent[] => w.events.splice(0, w.events.length);

/** Bring the human back into the running round at a safe spot, away from big snakes. Not while the ghost is still reclaiming. */
export const respawnPlayer = (w: World): void => {
  const p = getSnake(w, w.playerId);
  if (p && !p.alive && !w.ghost && w.lives > 0) respawn(w, p, true);
};
