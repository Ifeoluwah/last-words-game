import * as Phaser from 'phaser';
import { num } from '../shared/theme.ts';

const FIREFLIES = 14;

/** Moonlit graveyard behind the level: sky, moon, two hill layers, drifting fog, fireflies. */
export class Backdrop {
  private readonly fogFar: Phaser.GameObjects.TileSprite;
  private readonly fogNear: Phaser.GameObjects.TileSprite;

  constructor(scene: Phaser.Scene, w: number, h: number) {
    scene.add.image(0, 0, 'bg').setOrigin(0).setDisplaySize(w, h).setDepth(-20);
    const mx = w * 0.84;
    scene.add.image(mx, 84, 'glow').setTint(num('lavender')).setScale(6).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(-19);
    scene.add.image(mx, 84, 'moon').setDepth(-18);

    // Hills sit on the bottom edge; tileSprite repeats them across any level width.
    scene.add.tileSprite(0, h - 190, w, 120, 'hillsFar').setOrigin(0).setDepth(-17);
    this.fogFar = scene.add.tileSprite(0, h - 170, w, 64, 'fog').setOrigin(0).setAlpha(0.35).setDepth(-16);
    scene.add.tileSprite(0, h - 120, w, 100, 'hillsNear').setOrigin(0).setDepth(-15);
    this.fogNear = scene.add.tileSprite(0, h - 90, w, 64, 'fog').setOrigin(0).setAlpha(0.22).setDepth(7);

    for (let i = 0; i < FIREFLIES; i++) this.firefly(scene, w, h);
  }

  private firefly(scene: Phaser.Scene, w: number, h: number): void {
    const x = Phaser.Math.Between(20, w - 20);
    const y = Phaser.Math.Between(Math.round(h * 0.3), h - 40);
    const f = scene.add.image(x, y, 'firefly').setBlendMode(Phaser.BlendModes.ADD).setDepth(1).setAlpha(0);
    scene.tweens.add({
      targets: f,
      x: x + Phaser.Math.Between(-50, 50),
      y: y + Phaser.Math.Between(-30, 30),
      alpha: { from: 0, to: 0.9 },
      duration: Phaser.Math.Between(2200, 4200),
      delay: Phaser.Math.Between(0, 2500),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /** Slow fog drift. */
  update(delta: number): void {
    this.fogFar.tilePositionX += delta * 0.01;
    this.fogNear.tilePositionX -= delta * 0.02;
  }
}
