import * as Phaser from 'phaser';
import type { Cause } from '../shared/types.ts';

/**
 * THE asset manifest: every sprite key and the file it comes from.
 * Game code refers to keys (`SPRITE.player`), never to file paths.
 * To reskin, replace the PNG files (same names and sizes) or edit the paths here.
 * Paths are relative to game.html; files live in `public/assets/`.
 */
export const ASSET_BASE = '../assets/';

export const SPRITE = {
  player: 'sprites/player.png',
  ghost: 'sprites/ghost.png',
  stoneOther: 'sprites/stone-other.png',
  stoneSpike: 'sprites/stone-spike.png',
  stoneDoor: 'sprites/stone-door.png',
  stoneFall: 'sprites/stone-fall.png',
  stoneCrush: 'sprites/stone-crush.png',
  stoneFog: 'sprites/stone-fog.png',
  stoneGame: 'sprites/stone-game.png',
  glow: 'sprites/glow.png',
  light: 'sprites/light.png',
  door: 'sprites/door.png',
  doorFake: 'sprites/door-fake.png',
  rock: 'sprites/rock.png',
  mover: 'sprites/mover.png',
  spikes: 'sprites/spikes.png',
  gate: 'sprites/gate.png',
  spark: 'sprites/spark.png',
  bg: 'sprites/bg.png',
  moon: 'sprites/moon.png',
  hillsFar: 'sprites/hills-far.png',
  hillsNear: 'sprites/hills-near.png',
  fog: 'sprites/fog.png',
  fogWall: 'sprites/fog-wall.png',
  firefly: 'sprites/firefly.png',
  halo: 'sprites/halo.png',
  horns: 'sprites/horns.png',
} as const;

export type SpriteKey = keyof typeof SPRITE;

export const STONE_BY_CAUSE: Record<Cause, SpriteKey> = {
  other: 'stoneOther',
  spike: 'stoneSpike',
  door: 'stoneDoor',
  fall: 'stoneFall',
  crush: 'stoneCrush',
  fog: 'stoneFog',
};

export const stoneFor = (c: Cause): SpriteKey => STONE_BY_CAUSE[c];

/** Queue every manifest sprite in the Phaser loader under its key. */
export const loadSprites = (scene: Phaser.Scene): void => {
  scene.load.setPath(ASSET_BASE);
  for (const [key, file] of Object.entries(SPRITE)) scene.load.image(key, file);
};
