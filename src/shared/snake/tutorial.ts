import { DT } from './constants.ts';
import type { CueKind } from './cues.ts';
import { createWorld, addOrb, addSnake, getSnake, reviveAt } from './world.ts';
import { ORB } from './types.ts';
import type { DummyPlan, GameEvent, Snake, World } from './types.ts';

/** The four lessons, in order. */
export type TutorialStep = 'steer' | 'boost' | 'bite' | 'lunge';
export const TUTORIAL_STEPS: readonly TutorialStep[] = ['steer', 'boost', 'bite', 'lunge'];

/** A step lets you through after this long even if you have not managed it, so nobody gets stuck. */
export const STEP_PATIENCE = 10;
/** After this long without finishing, a pulsing arrow points at the target. */
export const ARROW_AFTER = 5;
/**
 * Which action cues a step shows. They are the live round's cues, with the live round's rules (see cues.ts): the bite lesson
 * shows the tail-tip ring, the lunge lesson the head ring (only once a lunge there would win). Steering and boosting have none.
 */
export const STEP_CUES: Record<TutorialStep, readonly CueKind[]> = { steer: [], boost: [], bite: ['snip'], lunge: ['lunge'] };

/** What each step says: a short title and one line, in mouse and touch wording. */
export const TUTORIAL_TEXT: Record<TutorialStep, { title: string; desktop: string; touch: string }> = {
  steer: { title: 'STEER', desktop: 'Move the mouse. Eat the orbs.', touch: 'Drag your left thumb. Eat the orbs.' },
  boost: { title: 'HOLD TO BOOST', desktop: 'Hold click or Space. Cut in front.', touch: 'Hold the right side. Cut in front.' },
  bite: { title: 'BITE THE GLOWING TAIL', desktop: 'Steer into the amber tip.', touch: 'Steer into the amber tip.' },
  lunge: { title: 'LUNGE', desktop: 'Right-click or Shift. Hit its head.', touch: 'Tap LUNGE. Hit its head.' },
};

/**
 * The three smart hints of the first real round. Each is shown once, ever. The wall hint says what the wall really does:
 * reclaiming works all round (it is not switched off in Sudden Death), so it does not say "no reclaims".
 */
export const HINT_TEXT = {
  tail: 'BITE THE TAIL',
  wall: 'WALL CLOSING \u00b7 STAY IN THE MIDDLE',
} as const;

/** The player's mass in the tutorial: big enough to boost and lunge freely, and to win a head-to-head against a dummy. */
const PLAYER_MASS = 40;

/** A small calm arena: just you, no bots, no ghosts, no ambient orbs, no clock, and you cannot die. */
export const createTutorialWorld = (seed: number): World => {
  const w = createWorld(seed);
  w.forgiving = true;
  w.mods.ambientOrbs = 0;
  w.mods.roundSeconds = 3600;
  const me = addSnake(w, 'player', 'you', null);
  w.playerId = me.id;
  reviveAt(w, me, 0, 300, -Math.PI / 2, PLAYER_MASS);
  me.spawnedAt = -10;
  return w;
};

const addDummy = (w: World, name: string, x: number, y: number, mass: number, plan: DummyPlan): Snake => {
  const s = addSnake(w, 'bot', name, null, 0.5);
  reviveAt(w, s, x, y, plan.heading, mass);
  s.dummy = plan;
  s.colorIndex = 3;
  // Not protected: it can be bitten and struck from the first second.
  s.spawnedAt = w.round.t - 10;
  return s;
};

/** What a step has seen so far. */
export type StepState = {
  step: TutorialStep;
  t: number;
  eaten: number;
  boosted: number;
  lunges: number;
  snipped: boolean;
  lungeNear: boolean;
  dummyDown: boolean;
  dummyId: number | null;
  /** Where the player was, and which way they faced, when the step began. */
  ox: number;
  oy: number;
  heading: number;
};

/** How far ahead of the player the boost dummy crosses. */
const CROSS_DISTANCE = 380;
const ORBS_NEEDED = 4;
const BOOST_SECONDS = 0.7;
const LUNGE_RANGE = 280;

/** Set up a step: place its orbs or its dummy relative to where the player is and which way they face. */
export const beginStep = (w: World, step: TutorialStep): StepState => {
  const me = getSnake(w, w.playerId);
  const ox = me?.x ?? 0;
  const oy = me?.y ?? 0;
  const facing = me?.angle ?? -Math.PI / 2;
  // If the way you face runs out of room before the wall, the step is laid out toward the middle instead.
  const room = w.round.wallR - 220;
  const h = Math.hypot(ox + Math.cos(facing) * 460, oy + Math.sin(facing) * 460) < room ? facing : Math.atan2(-oy, -ox);
  const fx = Math.cos(h);
  const fy = Math.sin(h);
  // "right" is a quarter turn clockwise from the way you face.
  const rx = -fy;
  const ry = fx;
  const st: StepState = { step, t: 0, eaten: 0, boosted: 0, lunges: 0, snipped: false, lungeNear: false, dummyDown: false, dummyId: null, ox, oy, heading: h };
  const at = (ahead: number, side: number): { x: number; y: number } => ({ x: ox + fx * ahead + rx * side, y: oy + fy * ahead + ry * side });
  if (me && step === 'lunge') me.mass = Math.max(me.mass, PLAYER_MASS);
  if (step === 'steer') {
    // The line starts a good way ahead so the label above your head has room, and stays on a phone's screen.
    for (let k = 0; k < 5; k++) {
      const p = at(150 + k * 40, Math.sin(k * 0.9) * 42);
      addOrb(w, p.x, p.y, 2, ORB.AMBIENT);
    }
  } else if (step === 'boost') {
    // It crosses your path from the left, slowly. Walking you arrive just after its head has passed; boosting you get there first.
    const speed = 0.45;
    const lead = 170 * speed * 2.0;
    const p = at(CROSS_DISTANCE, -lead);
    st.dummyId = addDummy(w, 'Drifter', p.x, p.y, 22, { pattern: 'line', heading: h + Math.PI / 2, speed, turn: 0 }).id;
  } else if (step === 'bite') {
    const p = at(250, 0);
    st.dummyId = addDummy(w, 'Spinner', p.x, p.y, 40, { pattern: 'circle', heading: h + Math.PI, speed: 0.5, turn: 1.1 }).id;
  } else {
    const p = at(240, -90);
    st.dummyId = addDummy(w, 'Target', p.x, p.y, 14, { pattern: 'line', heading: h + Math.PI / 2, speed: 0.2, turn: 0 }).id;
  }
  return st;
};

/**
 * Feed a step the events of the last frame and the time that passed. Returns true the moment the lesson is done (or the
 * patience has run out).
 */
export const stepDone = (w: World, st: StepState, events: readonly GameEvent[], dt = DT): boolean => {
  st.t += dt;
  const me = getSnake(w, w.playerId);
  if (!me) return false;
  const dummy = getSnake(w, st.dummyId);
  for (const e of events) {
    if (e.kind === 'eat') st.eaten++;
    else if (e.kind === 'snip' && e.snakeId === me.id) st.snipped = true;
    else if (e.kind === 'death' && e.snakeId === st.dummyId) st.dummyDown = true;
    else if (e.kind === 'lunge' && e.snakeId === me.id) {
      st.lunges++;
      if (dummy && Math.hypot(dummy.x - me.x, dummy.y - me.y) < LUNGE_RANGE) st.lungeNear = true;
    }
  }
  if (me.boosting) st.boosted += dt;
  const progress = (me.x - st.ox) * Math.cos(st.heading) + (me.y - st.oy) * Math.sin(st.heading);
  const done =
    st.step === 'steer'
      ? st.eaten >= ORBS_NEEDED
      : st.step === 'boost'
        ? st.boosted >= BOOST_SECONDS && progress >= CROSS_DISTANCE - 20
        : st.step === 'bite'
          ? st.snipped
          : st.lungeNear || st.dummyDown;
  return done || st.t >= STEP_PATIENCE;
};

/** Where the step wants the player to look: the next orb, or the dummy's head or glowing tail. For the guide ring. */
export const guidePoint = (w: World, st: StepState): { x: number; y: number } | null => {
  if (st.step === 'steer') {
    const me = getSnake(w, w.playerId);
    if (!me) return null;
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (const o of w.orbs) {
      const d = Math.hypot(o.x - me.x, o.y - me.y);
      if (d < bestD) {
        bestD = d;
        best = { x: o.x, y: o.y };
      }
    }
    return best;
  }
  const d = getSnake(w, st.dummyId);
  if (!d || !d.alive) return null;
  if (st.step === 'bite') return { x: d.segs[(d.segCount - 1) * 2] ?? d.x, y: d.segs[(d.segCount - 1) * 2 + 1] ?? d.y };
  return { x: d.x, y: d.y };
};

/** The dummy of a step is out of play for good once it dies (no respawn). */
export const retireDummy = (w: World, id: number): void => {
  const d = getSnake(w, id);
  if (d) d.retired = true;
};
