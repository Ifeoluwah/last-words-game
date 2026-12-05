import { css } from '../shared/theme.ts';
import { applyThemeCss } from './themeCss.ts';
import * as Phaser from 'phaser';
import { installKeyboard } from './input.ts';
import { Boot } from './scenes/Boot.ts';
import { Clear } from './scenes/Clear.ts';
import { Game } from './scenes/Game.ts';
import { Preloader } from './scenes/Preloader.ts';
import { RaceEnd } from './scenes/RaceEnd.ts';
import { Splash } from './scenes/Splash.ts';
import { installTouchControls } from './touchControls.ts';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: css('night'),
  pixelArt: true,
  input: { activePointers: 3 },
  scale: {
    // Portrait 540x960 window, scaled to fit the webview and centred.
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 540,
    height: 960,
  },
  scene: [Boot, Preloader, Splash, Game, Clear, RaceEnd],
};

document.addEventListener('DOMContentLoaded', () => {
  applyThemeCss();
  installKeyboard();
  const controls = document.getElementById('controls');
  if (controls) installTouchControls(controls);
  new Phaser.Game(config);
});
