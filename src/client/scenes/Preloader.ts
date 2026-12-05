import * as Phaser from 'phaser';
import { css, num, textStyle } from '../../shared/theme.ts';
import { api } from '../api.ts';
import { loadSprites } from '../assets.ts';
import { startSession } from '../session.ts';
import { VIEW_H, VIEW_W } from '../view.ts';

/** `?exportArt=1` regenerates the PNGs in public/assets/sprites (see tools/export-art.mjs). */
const exportMode = (): boolean => new URLSearchParams(window.location.search).has('exportArt');

export class Preloader extends Phaser.Scene {
  constructor() {
    super('Preloader');
  }

  preload(): void {
    this.scale.setGameSize(VIEW_W, VIEW_H);
    this.cameras.main.setBackgroundColor(css('night'));
    const bar = this.add.rectangle(VIEW_W / 2 - 160, 490, 4, 10, num('teal')).setOrigin(0, 0.5);
    this.add.rectangle(VIEW_W / 2, 490, 320, 14).setStrokeStyle(2, num('purple'));
    this.load.on('progress', (p: number) => bar.setSize(Math.max(4, 320 * p), 10));
    if (!exportMode()) loadSprites(this);
  }

  create(): void {
    const msg = this.add.text(VIEW_W / 2, 440, 'Digging up the graveyard…', textStyle(22, 'mint')).setOrigin(0.5);
    if (exportMode()) {
      void this.exportArt(msg);
      return;
    }
    const load = (): void => {
      msg.setText('Digging up the graveyard…');
      api
        .init()
        .then((data) => {
          startSession(data);
          this.scene.start('Splash');
        })
        .catch((e: unknown) => {
          msg.setText(`${e instanceof Error ? e.message : 'Could not load.'}\n\nTap to retry`);
          this.input.once('pointerdown', load);
        });
    };
    load();
  }

  private async exportArt(msg: Phaser.GameObjects.Text): Promise<void> {
    const art = await import('../artgen.ts');
    art.buildTextures(this);
    document.body.dataset.art = JSON.stringify(art.exportSprites(this));
    msg.setText('Art exported.');
  }
}
