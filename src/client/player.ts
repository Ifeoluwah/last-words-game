import * as Phaser from 'phaser';
import { num } from '../shared/theme.ts';
import type { PlayerState } from '../shared/sim/types.ts';

/** The player's sprite. All movement comes from the shared sim; this only draws it. */
/** Drawn half again as big as than the hitbox so it reads on a phone. */
const SCALE = 1.5;

export class PlayerView {
  readonly sprite: Phaser.GameObjects.Image;
  private readonly light: Phaser.GameObjects.Image;
  private wasGround = true;
  private lastVy = 0;
  private squash = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.light = scene.add.image(0, 0, 'glow').setTint(num('mint')).setScale(1).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(5.9);
    this.sprite = scene.add.image(0, 0, 'player').setOrigin(0).setDepth(6);
  }

  sync(s: PlayerState): void {
    if (s.onGround && !this.wasGround && this.lastVy > 220) this.land(s);
    this.wasGround = s.onGround;
    this.lastVy = s.onGround ? 0 : s.vy;

    this.sprite.setFlipX(s.facing === -1);

    // Run bob on the ground; stretch while airborne; squash for a few frames after landing.
    const bob = s.onGround && Math.abs(s.vx) > 1 ? -Math.abs(Math.sin(s.tick * 0.35)) * 1.5 : 0;
    this.squash = Math.max(0, this.squash - 0.04);
    const stretch = s.onGround ? 1 - this.squash * 0.35 : 1 + Math.min(0.15, Math.abs(s.vy) / 3500);
    const sx = (2 - stretch) * SCALE;
    const sy = stretch * SCALE;
    this.sprite.setScale(sx, sy);
    // Feet stay on the floor and the body stays centred on the hitbox.
    this.sprite.setPosition(s.x + 6 - 6 * sx, s.y + 16 - 16 * sy + bob);
    this.light.setPosition(s.x + 6, s.y + 8);
  }

  /** Small dust puff and squash on landing. */
  private land(s: PlayerState): void {
    this.squash = 1;
    for (let i = 0; i < 5; i++) {
      const p = this.scene.add.image(s.x + 6, s.y + 16, 'spark').setTint(num('lavender')).setDepth(5).setAlpha(0.8);
      const dir = i % 2 ? 1 : -1;
      this.scene.tweens.add({
        targets: p,
        x: p.x + dir * Phaser.Math.Between(4, 12),
        y: p.y - Phaser.Math.Between(1, 6),
        alpha: 0,
        duration: 280,
        onComplete: () => p.destroy(),
      });
    }
  }

  /** Mint afterimages while dashing. */
  trail(s: PlayerState): void {
    if (s.dashFrames === 0) return;
    const img = this.scene.add.image(this.sprite.x, this.sprite.y, 'player').setOrigin(0).setTint(num('mint')).setAlpha(0.55).setDepth(5.8).setFlipX(this.sprite.flipX);
    img.setScale(this.sprite.scaleX, this.sprite.scaleY);
    this.scene.tweens.add({ targets: img, alpha: 0, duration: 220, onComplete: () => img.destroy() });
  }

  show(v: boolean): void {
    this.sprite.setVisible(v);
    this.light.setVisible(v);
    this.wasGround = true;
    this.lastVy = 0;
  }
}
