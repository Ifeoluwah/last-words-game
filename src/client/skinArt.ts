import * as Phaser from 'phaser';
import { css } from '../shared/theme.ts';

/** Textures the skins need that are not in the sprite manifest. Drawn here in code, so no new image files. */
export const makeSkinTextures = (scene: Phaser.Scene): void => {
  if (scene.textures.exists('chevron')) return;
  const tex = scene.textures.createCanvas('chevron', 32, 32);
  const ctx = tex?.getContext();
  if (!tex || !ctx) return;
  ctx.strokeStyle = css('white');
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(7, 23);
  ctx.lineTo(16, 9);
  ctx.lineTo(25, 23);
  ctx.stroke();
  tex.refresh();
};
