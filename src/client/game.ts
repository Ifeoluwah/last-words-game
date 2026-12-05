import * as Phaser from 'phaser';
import { css } from '../shared/theme.ts';
import { Arena } from './scenes/Arena.ts';
import { Preloader } from './scenes/Preloader.ts';
import { applyThemeCss } from './themeCss.ts';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: css('void'),
  input: { activePointers: 4 },
  // The arena fills whatever window it is in; the camera zoom keeps the view size the same on phones and desktops.
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  render: { antialias: true },
  scene: [Preloader, Arena],
};

document.addEventListener('DOMContentLoaded', () => {
  applyThemeCss();
  new Phaser.Game(config);
});
