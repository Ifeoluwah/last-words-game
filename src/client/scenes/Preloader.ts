import * as Phaser from 'phaser';
import { css, textStyle } from '../../shared/theme.ts';
import { SPRITE, loadSprites } from '../assets.ts';
import { NO_ART_FALLBACK } from '../arenaConfig.ts';
import { noteMissing } from '../loadReport.ts';

/** `?exportArt=1` regenerates the PNGs in public/assets/sprites (see tools/export-art.mjs). */
const exportMode = (): boolean => new URLSearchParams(window.location.search).has('exportArt');

export class Preloader extends Phaser.Scene {
  constructor() {
    super('Preloader');
  }

  preload(): void {
    this.cameras.main.setBackgroundColor(css('void'));
    this.add.text(this.scale.width / 2, this.scale.height / 2, 'VIPER RUSH', textStyle(28, 'cyan')).setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.error(`[sprites] could not load ${file.key} from ${file.url}`);
    });
    if (!exportMode()) loadSprites(this);
  }

  create(): void {
    if (exportMode()) {
      void this.exportArt();
      return;
    }
    // A sprite that failed to arrive (a missing or stale file on the server) is drawn by Phaser as a bright green square, and the
    // floor turns into a green grid. Draw it ourselves instead, with the same code the PNG files were exported from.
    const lost = Object.keys(SPRITE).filter((key) => !this.textures.exists(key));
    if (lost.length === 0 || NO_ART_FALLBACK) {
      this.scene.start('Arena');
      return;
    }
    for (const key of lost) noteMissing(key);
    console.error(`[sprites] drawing these with the built-in art: ${lost.join(', ')}`);
    void import('../artgen.ts')
      .then((art) => art.buildTextures(this))
      .catch((e: unknown) => console.error('[sprites] the built-in art could not be loaded', e))
      .finally(() => this.scene.start('Arena'));
  }

  private async exportArt(): Promise<void> {
    const art = await import('../artgen.ts');
    art.buildTextures(this);
    document.body.dataset.art = JSON.stringify(art.exportSprites(this));
  }
}
