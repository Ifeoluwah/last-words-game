import type { ThemeColor } from './theme.ts';

/** Skins are purely cosmetic and unlock by playing. Every skin is defined here, and drawn from theme.ts colours. */
export type SkinId = 'default' | 'upvote-viper' | 'downvote-phantom' | 'synthwave' | 'glitch' | 'gold-crown';

export type Career = { kills: number; snips: number; missions: number; wins: number; streak: number };

export type UnlockKind = 'kills' | 'snips' | 'streak' | 'missions' | 'wins';

export type SkinDef = {
  id: SkinId;
  name: string;
  /** null: everyone has it. */
  unlock: { kind: UnlockKind; target: number } | null;
  /** Shown when a locked swatch is tapped. */
  how: string;
  /** Body colour at the head and at the tail. Same colour twice means a flat body. */
  body: [ThemeColor, ThemeColor];
  /** Extra drawing on top of the body. */
  deco: 'none' | 'chevrons' | 'mist' | 'wire' | 'crown';
  /** Colour of the soft glow along the body. null keeps the snake's own colour. */
  glow: ThemeColor | null;
};

export const SKINS: readonly SkinDef[] = [
  { id: 'default', name: 'Classic', unlock: null, how: 'You start with this one', body: ['cyan', 'cyan'], deco: 'none', glow: null },
  { id: 'upvote-viper', name: 'Upvote Viper', unlock: { kind: 'kills', target: 10 }, how: '10 kills to unlock', body: ['upvote', 'upvote'], deco: 'chevrons', glow: 'upvote' },
  { id: 'downvote-phantom', name: 'Downvote Phantom', unlock: { kind: 'snips', target: 10 }, how: '10 tail snips to unlock', body: ['downvote', 'ice'], deco: 'mist', glow: 'ice' },
  { id: 'synthwave', name: 'Synthwave Wyrm', unlock: { kind: 'streak', target: 3 }, how: 'Play 3 days in a row to unlock', body: ['cyan', 'synthPink'], deco: 'none', glow: 'synthPink' },
  { id: 'glitch', name: 'Glitch Serpent', unlock: { kind: 'missions', target: 5 }, how: 'Complete 5 daily missions to unlock', body: ['deep', 'deep'], deco: 'wire', glow: 'glitch' },
  { id: 'gold-crown', name: 'Gold Crown Wyrm', unlock: { kind: 'wins', target: 1 }, how: 'Finish #1 in a round to unlock', body: ['indigo', 'violet'], deco: 'crown', glow: 'gold' },
];

export const parseSkin = (v: unknown): SkinId | null => SKINS.find((s) => s.id === v)?.id ?? null;

export const skinById = (id: SkinId | undefined | null): SkinDef => SKINS.find((s) => s.id === id) ?? SKINS[0] ?? FALLBACK;

const FALLBACK: SkinDef = { id: 'default', name: 'Classic', unlock: null, how: '', body: ['cyan', 'cyan'], deco: 'none', glow: null };

const valueOf = (c: Career, kind: UnlockKind): number => c[kind];

export const isUnlocked = (def: SkinDef, c: Career): boolean => def.unlock === null || valueOf(c, def.unlock.kind) >= def.unlock.target;

/** Every skin this career has earned. */
export const unlockedSkins = (c: Career): SkinId[] => SKINS.filter((s) => isUnlocked(s, c)).map((s) => s.id);

/** "4/10" style progress for a locked skin, or '' if there is none to show. */
export const progressText = (def: SkinDef, c: Career): string =>
  def.unlock === null ? '' : `${Math.min(valueOf(c, def.unlock.kind), def.unlock.target)}/${def.unlock.target}`;
