import * as Phaser from 'phaser';

/**
 * THE asset manifest: every sprite key and the file it comes from.
 * Game code refers to keys (`SPRITE.seg`), never to file paths.
 * To reskin, replace the PNG files (same names and sizes) or edit the paths here.
 * Paths are relative to game.html; files live in `public/assets/`.
 */
export const ASSET_BASE = '../assets/';
export { FONT_FILES, loadFonts } from './fonts.ts';

export const SPRITE = {
  /** Soft-edged white disc. Snake bodies are this, tinted. */
  seg: 'sprites/seg.png',
  /** The whites of the eyes, facing right. */
  eyes: 'sprites/eyes.png',
  /** The two pupils, drawn over the eyes and moved to look around (see lifeView.ts). */
  pupils: 'sprites/pupils.png',
  /** Radial glow, used additively under heads, orbs and zones. */
  glow: 'sprites/glow.png',
  orb: 'sprites/orb.png',
  /** One repeating tile of the hex grid floor. */
  hex: 'sprites/hex.png',
  /** A flat soft-edged disc: snake ribbons are made of these. */
  ribbon: 'sprites/ribbon.png',
  /** A small white triangle: the team mark next to a snake's name. */
  mark: 'sprites/mark.png',
  spark: 'sprites/spark.png',
  crown: 'sprites/crown.png',
  /** The Phase Shield pickup: the only hexagon in the game, so it reads at a glance. */
  shield: 'sprites/shield.png',
} as const;

export type SpriteKey = keyof typeof SPRITE;

/** Queue every manifest sprite in the Phaser loader under its key. */
export const loadSprites = (scene: Phaser.Scene): void => {
  scene.load.setPath(ASSET_BASE);
  for (const [key, file] of Object.entries(SPRITE)) scene.load.image(key, file);
};
