import type { ThemeColor } from './theme.ts';

/** Skins are purely cosmetic and unlock by playing. Every skin is defined here, and drawn from theme.ts colours. */
export type SkinId = 'default' | 'upvote-viper' | 'downvote-phantom' | 'synthwave' | 'glitch' | 'gilded-fang';

export type Career = { kills: number; snips: number; missions: number; wins: number; streak: number };

export type UnlockKind = 'kills' | 'snips' | 'streak' | 'missions' | 'wins';

/** Trails follow the snake; bursts go off once. All cosmetic: no effect on play or score. Sizes and rates: theme.ts FX.signature. */
export type TrailKind = 'sparks' | 'flame' | 'mist';
export type BurstKind = 'fire' | 'ice' | 'neon' | 'glitch' | 'pixels' | 'gold';
export type Burst = { kind: BurstKind; colors: readonly ThemeColor[] };

/**
 * A skin's signature effect. Shown on the player, on ghost snakes and live players wearing the skin (never on bots).
 * `label` is the picker line ("Signature: <label>"). Lunge and death bursts go off at the snake; kill bursts at the
 * killer's head, on each kill.
 */
export type Signature = {
  label: string;
  trail?: { kind: TrailKind; when: 'boost' | 'always'; colors: readonly ThemeColor[] };
  /** A faint ripple of grid dots that keeps spreading from under the head. */
  ripple?: ThemeColor;
  lunge?: Burst;
  kill?: Burst;
  death?: Burst;
};

export type SkinDef = {
  id: SkinId;
  name: string;
  /** null: everyone has it. */
  unlock: { kind: UnlockKind; target: number } | null;
  /** Shown when a locked swatch is tapped. */
  how: string;
  /** Body colour at the head and at the tail. Same colour twice means a flat body. */
  body: [ThemeColor, ThemeColor];
  /** Extra drawing on top of the body. 'fang': darker diamond scales along the back and two curved horns on the head. */
  deco: 'none' | 'chevrons' | 'mist' | 'wire' | 'fang';
  /** Colour of the soft glow along the body. null keeps the snake's own colour. */
  glow: ThemeColor | null;
  signature: Signature;
};

// Ids are the stable, stored identifiers (Redis, the round request, old clients) and are never renamed, even when the
// shown name changes: 'upvote-viper' is Solar Viper's id, 'downvote-phantom' is Frost Phantom's, on purpose.
// The one exception: 'gold-crown' became 'gilded-fang' (the crown is kept for the leader and yesterday's champion).
// Old data still reads through LEGACY_SKIN_IDS, and the server rewrites a player's saved skins the next time it reads them.
export const SKINS: readonly SkinDef[] = [
  {
    id: 'default', name: 'Classic', unlock: null, how: 'You start with this one', body: ['skinClassic', 'skinClassic'], deco: 'none', glow: null,
    signature: { label: 'cyan spark trail', trail: { kind: 'sparks', when: 'boost', colors: ['cyan', 'ice', 'white'] } },
  },
  {
    id: 'upvote-viper', name: 'Solar Viper', unlock: { kind: 'kills', target: 10 }, how: '10 kills to unlock', body: ['skinSolar', 'skinSolar'], deco: 'chevrons', glow: 'skinSolar',
    signature: {
      label: 'flame trail',
      trail: { kind: 'flame', when: 'boost', colors: ['skinSolar', 'orange', 'ember', 'candle'] },
      lunge: { kind: 'fire', colors: ['skinSolar', 'orange', 'candle'] },
    },
  },
  {
    id: 'downvote-phantom', name: 'Frost Phantom', unlock: { kind: 'snips', target: 10 }, how: '10 tail snips to unlock', body: ['skinFrost', 'ice'], deco: 'mist', glow: 'ice',
    signature: {
      label: 'frost mist trail',
      trail: { kind: 'mist', when: 'always', colors: ['ice', 'skinFrost', 'white'] },
      death: { kind: 'ice', colors: ['ice', 'white', 'skinFrost'] },
    },
  },
  {
    id: 'synthwave', name: 'Synthwave Wyrm', unlock: { kind: 'streak', target: 3 }, how: 'Play 3 days in a row to unlock', body: ['skinSynthA', 'skinSynthB'], deco: 'none', glow: 'skinSynthB',
    signature: { label: 'neon grid ripple', ripple: 'skinSynthB', kill: { kind: 'neon', colors: ['skinSynthB', 'skinSynthA', 'magenta'] } },
  },
  {
    id: 'glitch', name: 'Glitch Serpent', unlock: { kind: 'missions', target: 5 }, how: 'Complete 5 daily missions to unlock', body: ['skinGlitch', 'skinGlitch'], deco: 'wire', glow: 'skinGlitch',
    signature: {
      label: 'glitch flicker',
      lunge: { kind: 'glitch', colors: ['glitch', 'magenta', 'cyan'] },
      death: { kind: 'pixels', colors: ['glitch', 'magenta', 'white'] },
    },
  },
  {
    id: 'gilded-fang', name: 'Gilded Fang', unlock: { kind: 'wins', target: 1 }, how: 'Finish #1 in a round to unlock', body: ['skinGildA', 'skinGildB'], deco: 'fang', glow: 'skinGildA',
    signature: { label: 'golden sparks', kill: { kind: 'gold', colors: ['gold', 'skinGildA', 'candle'] } },
  },
];

/** Retired ids and the skin they are now. Stored runs, equipped values and old clients may still send these. */
export const LEGACY_SKIN_IDS: Readonly<Record<string, SkinId>> = { 'gold-crown': 'gilded-fang' };

export const parseSkin = (v: unknown): SkinId | null => {
  const id = typeof v === 'string' ? (LEGACY_SKIN_IDS[v] ?? v) : v;
  return SKINS.find((s) => s.id === id)?.id ?? null;
};

/** The skin for an id, a retired id or anything else (unknown means Classic). Live players may send any string. */
/**
 * Gilded Fang's horn outline, shared by the arena texture (skinArt.ts) and the picker SVG (snakeSvg.ts) so they match.
 * Points are [radius, degrees] from the head's centre in units where the head's radius is 16, for a head facing 0 degrees
 * and the horn on the side `side` (-1 or 1): base, outer control, tip, inner control, base.
 */
export const HORN: readonly (readonly [number, number])[] = [
  [12, -68],
  [36, -84],
  [40, -120],
  [24, -124],
  [12, -118],
];

export const skinById = (id: string | undefined | null): SkinDef => SKINS.find((s) => s.id === parseSkin(id)) ?? SKINS[0] ?? FALLBACK;

const FALLBACK: SkinDef = { id: 'default', name: 'Classic', unlock: null, how: '', body: ['skinClassic', 'skinClassic'], deco: 'none', glow: null, signature: { label: '' } };

const valueOf = (c: Career, kind: UnlockKind): number => c[kind];

export const isUnlocked = (def: SkinDef, c: Career): boolean => def.unlock === null || valueOf(c, def.unlock.kind) >= def.unlock.target;

/** Every skin this career has earned. */
export const unlockedSkins = (c: Career): SkinId[] => SKINS.filter((s) => isUnlocked(s, c)).map((s) => s.id);

/** "4/10" style progress for a locked skin, or '' if there is none to show. */
export const progressText = (def: SkinDef, c: Career): string =>
  def.unlock === null ? '' : `${Math.min(valueOf(c, def.unlock.kind), def.unlock.target)}/${def.unlock.target}`;
