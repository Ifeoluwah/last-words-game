import { START_MASS } from '../shared/snake/constants.ts';

export const PARAMS = new URLSearchParams(window.location.search);
export const PERF = PARAMS.has('perf');
/** ?round=30 shortens a round, for testing the end of a round. */
export const ROUND_OVERRIDE = Number(PARAMS.get('round') ?? 0);
/** ?die=4 sends you into the wall 4 seconds after you spawn, to test the death sequence. */
export const DIE_AFTER = Number(PARAMS.get('die') ?? 0);
/** ?die=3&dies=3 does it up to 3 times, to test running out of lives. */
/** ?at=100,0 starts you at that spot (to put two test players next to each other). */
const AT = (PARAMS.get('at') ?? '').split(',').map(Number);
export const START_AT: { x: number; y: number } | null = AT.length === 2 && AT.every(Number.isFinite) ? { x: AT[0] ?? 0, y: AT[1] ?? 0 } : null;
export const DIES = Number(PARAMS.get('dies') ?? 1);
/** ?tut=3 runs the first-run tutorial from step 3 (1 to 4) every time you press PLAY, to test it. */
export const TUTORIAL_FORCED = PARAMS.has('tut');
/** ?hint=tail (or reclaim, wall) shows that smart hint at once, to test it. */
export const HINT_FORCED = PARAMS.get('hint');
/** ?noart=1 switches the built-in sprite fallback off, so a missing sprite file shows as Phaser's green square. Used only by the look check, to prove it notices. */
export const NO_ART_FALLBACK = PARAMS.has('noart');
export const TUTORIAL_START = Math.max(0, Math.floor(Number(PARAMS.get('tut') ?? 1)) - 1);

/**
 * Camera zoom. Phones (narrow) get a tighter view so snakes stay big; big screens see more of the arena.
 * Growing pulls the camera back so a long snake still fits.
 */
export const zoomFor = (width: number, height: number, mass: number): number => {
  const base = Math.min(1.1, Math.max(0.9, 0.9 + (Math.min(width, height) - 390) / 1500));
  return base / (1 + 0.0015 * Math.max(0, mass - START_MASS));
};

