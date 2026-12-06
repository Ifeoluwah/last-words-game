import * as Phaser from 'phaser';
import { css } from '../shared/theme.ts';
import { Arena } from './scenes/Arena.ts';
import { Preloader } from './scenes/Preloader.ts';
import { loadFonts } from './fonts.ts';
import { applyThemeCss } from './themeCss.ts';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: css('backdrop'),
  input: { activePointers: 4 },
  // The arena fills whatever window it is in; the camera zoom keeps the view size the same on phones and desktops.
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  render: { antialias: true },
  // All sound is made by our own Web Audio engine (client/sound.ts); Phaser's would just open a second audio context.
  audio: { noAudio: true },
  scene: [Preloader, Arena],
};

document.addEventListener('DOMContentLoaded', () => {
  applyThemeCss();
  // The font first (so canvas text is drawn in it), then the game. A slow font never blocks for long.
  void loadFonts().then(() => new Phaser.Game(config));
});
