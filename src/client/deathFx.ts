import * as Phaser from 'phaser';
import { num } from '../shared/theme.ts';
import type { ThemeColor } from '../shared/theme.ts';

/** A burst of sparks and a ring where a snake died. Big for you, small for bots. Every piece destroys itself. */
export class DeathFx {
  constructor(private readonly scene: Phaser.Scene) {}

  burst(x: number, y: number, color: ThemeColor, big: boolean): void {
    const tint = num(color);
    const count = big ? 26 : 8;
    const reach = big ? 190 : 80;
    const ring = this.scene.add.image(x, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(40).setTint(tint).setAlpha(0.9).setScale(0.3);
    this.scene.tweens.add({
      targets: ring,
      scale: big ? 7 : 2.6,
      alpha: 0,
      duration: big ? 700 : 380,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const d = reach * (0.5 + Math.random() * 0.6);
      const spark = this.scene.add.image(x, y, 'spark').setBlendMode(Phaser.BlendModes.ADD).setDepth(41).setTint(tint).setScale(big ? 0.9 : 0.5);
      this.scene.tweens.add({
        targets: spark,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        alpha: 0,
        scale: 0.1,
        duration: (big ? 650 : 400) + Math.random() * 200,
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }
}
