import * as Phaser from 'phaser';

/** Nothing to load up front: all art is generated in code by the Preloader. */
export class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.scene.start('Preloader');
  }
}
