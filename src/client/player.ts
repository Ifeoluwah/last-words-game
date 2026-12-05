import * as Phaser from 'phaser';
import type { PlayerState } from '../shared/sim/types.ts';

/** The player's sprite. All movement comes from the shared sim; this only draws it. */
export class PlayerView {
  readonly sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(0, 0, 'player').setOrigin(0).setDepth(6);
  }

  sync(s: PlayerState): void {
    this.sprite.setPosition(s.x, s.y);
    if (s.vx > 1) this.sprite.setFlipX(false);
    else if (s.vx < -1) this.sprite.setFlipX(true);
    // Small stretch while rising or falling fast.
    const stretch = s.onGround ? 1 : 1 + Math.min(0.12, Math.abs(s.vy) / 4000);
    this.sprite.setScale(2 - stretch, stretch);
  }

  show(v: boolean): void {
    this.sprite.setVisible(v);
  }
}
