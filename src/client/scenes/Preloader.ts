import * as Phaser from 'phaser';
import { css, textStyle } from '../../shared/theme.ts';
import { loadSprites } from '../assets.ts';

/** `?exportArt=1` regenerates the PNGs in public/assets/sprites (see tools/export-art.mjs). */
const exportMode = (): boolean => new URLSearchParams(window.location.search).has('exportArt');

export class Preloader extends Phaser.Scene {
  constructor() {
    super('Preloader');
  }

  preload(): void {
    this.cameras.main.setBackgroundColor(css('void'));
    this.add.text(this.scale.width / 2, this.scale.height / 2, 'SOUL SERPENT', textStyle(28, 'cyan')).setOrigin(0.5);
    if (!exportMode()) loadSprites(this);
  }

  create(): void {
    if (exportMode()) {
      void this.exportArt();
      return;
    }
    this.scene.start('Arena');
  }

  private async exportArt(): Promise<void> {
    const art = await import('../artgen.ts');
    art.buildTextures(this);
    document.body.dataset.art = JSON.stringify(art.exportSprites(this));
  }
}
