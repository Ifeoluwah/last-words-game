import * as Phaser from 'phaser';
import { num } from '../shared/theme.ts';
import { VIEW_H, VIEW_W } from './view.ts';

/**
 * Moonlit graveyard behind the level. Sky, moon and drifting fog are fixed to the screen;
 * the hills sit at the foot of the tower and scroll away as you climb; fireflies are spread up the whole tower.
 */
export class Backdrop {
  private readonly fogFar: Phaser.GameObjects.TileSprite;
  private readonly fogNear: Phaser.GameObjects.TileSprite;

  constructor(scene: Phaser.Scene, worldW: number, worldH: number) {
    scene.add.image(0, 0, 'bg').setOrigin(0).setDisplaySize(VIEW_W, VIEW_H).setScrollFactor(0).setDepth(-20);
    const mx = VIEW_W * 0.8;
    scene.add.image(mx, 110, 'glow').setTint(num('lavender')).setScale(6).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0).setDepth(-19);
    scene.add.image(mx, 110, 'moon').setScrollFactor(0).setDepth(-18);

    scene.add.tileSprite(0, worldH - 190, worldW, 120, 'hillsFar').setOrigin(0).setDepth(-17);
    scene.add.tileSprite(0, worldH - 120, worldW, 100, 'hillsNear').setOrigin(0).setDepth(-15);
    this.fogFar = scene.add.tileSprite(0, VIEW_H * 0.55, VIEW_W, 64, 'fog').setOrigin(0).setAlpha(0.18).setScrollFactor(0).setDepth(-16);
    this.fogNear = scene.add.tileSprite(0, VIEW_H * 0.8, VIEW_W, 64, 'fog').setOrigin(0).setAlpha(0.12).setScrollFactor(0).setDepth(7);

    const count = Math.max(14, Math.round(14 * (worldH / VIEW_H)));
    for (let i = 0; i < count; i++) this.firefly(scene, worldW, worldH);
  }

  private firefly(scene: Phaser.Scene, w: number, h: number): void {
    const x = Phaser.Math.Between(20, w - 20);
    const y = Phaser.Math.Between(40, h - 40);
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
