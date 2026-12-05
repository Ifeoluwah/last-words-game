import { AMBIENT_ORBS } from './snake/constants.ts';
import type { WorldMods } from './snake/types.ts';

/** Everything the daily rule can change. This is the ONE place a daily modifier is defined. */
export type DailyModId = 'tail-frenzy' | 'turbo' | 'feast' | 'lights-out' | 'big-hot';

export type DailyModifier = {
  id: DailyModId;
  /** Shown as "TODAY: TAIL FRENZY" and in the daily post title. */
  name: string;
  /** The short effect line shown with the name in the round-start banner. */
  effect: string;
  /** Round score for one tail snip (normally 5). */
  snipPoints: number;
  /** Multiplier on everyone's speed. */
  speed: number;
  /** Multiplier on how many ambient orbs the arena keeps. */
  orbs: number;
  /** Multiplier on the Hot Zone radius. */
  hotRadius: number;
  /** Dark arena: snakes are lit only by their own glow. */
  dark: boolean;
};

const BASE = { snipPoints: 5, speed: 1, orbs: 1, hotRadius: 1, dark: false } as const;

export const DAILY_MODIFIERS: readonly DailyModifier[] = [
  { ...BASE, id: 'tail-frenzy', name: 'Tail Frenzy', effect: 'SNIPS WORTH 2X', snipPoints: 10 },
  { ...BASE, id: 'turbo', name: 'Turbo Day', effect: '+30% SPEED', speed: 1.3 },
  { ...BASE, id: 'feast', name: 'Feast Day', effect: '2X ORBS', orbs: 2 },
  { ...BASE, id: 'lights-out', name: 'Lights Out', effect: 'DARK ARENA', dark: true },
  { ...BASE, id: 'big-hot', name: 'Big Hot Zones', effect: 'WIDER HOT ZONES', hotRadius: 1.8 },
];

/** FNV-1a: a small stable hash, so every player on the same UTC day gets the same picks. */
export const dailyHash = (day: string, salt: string): number => {
  let h = 2166136261;
  for (const ch of `${day}:${salt}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
};

export const modifierFor = (day: string): DailyModifier =>
  DAILY_MODIFIERS[dailyHash(day, 'modifier') % DAILY_MODIFIERS.length] ?? DAILY_MODIFIERS[0] ?? { ...BASE, id: 'turbo', name: 'Turbo Day', effect: '+30% SPEED' };

export const modifierById = (id: string): DailyModifier | undefined => DAILY_MODIFIERS.find((m) => m.id === id);

/** The world settings for a modifier. Applied before the arena is populated. */
export const modsFor = (m: DailyModifier, base: WorldMods): WorldMods => ({
  ...base,
  speed: base.speed * m.speed,
  ambientOrbs: Math.round(AMBIENT_ORBS * m.orbs),
  hotRadius: base.hotRadius * m.hotRadius,
  snipPoints: m.snipPoints,
  dark: m.dark,
});

export const dailyTitle = (dayNumber: number, m: DailyModifier): string => `Soul Serpent \u2014 Day ${dayNumber}: ${m.name}`;
