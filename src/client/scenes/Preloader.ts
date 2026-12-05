import * as Phaser from 'phaser';
import { api } from '../api.ts';
import { buildTextures } from '../art.ts';
import { startSession } from '../session.ts';

const STYLE = { fontFamily: 'monospace', fontSize: '24px', color: '#8ff5e6', align: 'center' };

export class Preloader extends Phaser.Scene {
  constructor() {
    super('Preloader');
  }

  create(): void {
    buildTextures(this);
    this.cameras.main.setBackgroundColor('#0d0720');
    const msg = this.add.text(480, 270, 'Digging up the graveyard…', STYLE).setOrigin(0.5);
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
}
