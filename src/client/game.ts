import { css } from '../shared/theme.ts';
import { applyThemeCss } from './themeCss.ts';
import * as Phaser from 'phaser';
import { installKeyboard } from './input.ts';
import { Boot } from './scenes/Boot.ts';
import { Clear } from './scenes/Clear.ts';
import { Game } from './scenes/Game.ts';
import { Preloader } from './scenes/Preloader.ts';
import { Splash } from './scenes/Splash.ts';
import { installTouchControls } from './touchControls.ts';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: css('night'),
  pixelArt: true,
  input: { activePointers: 3 },
  scale: {
    // Fixed 960x540 world, scaled to fit the webview and centred.
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540,
  },
  scene: [Boot, Preloader, Splash, Game, Clear],
};

document.addEventListener('DOMContentLoaded', () => {
  applyThemeCss();
  installKeyboard();
  const controls = document.getElementById('controls');
  if (controls) installTouchControls(controls);
  new Phaser.Game(config);
});
