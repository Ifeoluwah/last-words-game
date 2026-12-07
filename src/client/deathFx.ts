import * as Phaser from 'phaser';
import { FONT_FAMILY, ROLE, css, num } from '../shared/theme.ts';
import type { ThemeColor } from '../shared/theme.ts';
import type { GameEvent, World } from '../shared/snake/types.ts';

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

  /** Amber shards flying off a bitten tail. */
  shards(x: number, y: number, big: boolean): void {
    const tint = num(ROLE.weak);
    for (let i = 0; i < (big ? 14 : 7); i++) {
      const a = Math.random() * Math.PI * 2;
      const d = (big ? 110 : 60) * (0.4 + Math.random() * 0.8);
      const shard = this.scene.add.image(x, y, 'spark').setBlendMode(Phaser.BlendModes.ADD).setDepth(41).setTint(tint).setScale(big ? 0.8 : 0.5).setRotation(a);
      this.scene.tweens.add({
        targets: shard,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        alpha: 0,
        scale: 0.1,
        rotation: a + 3,
        duration: 450 + Math.random() * 200,
        ease: 'Cubic.easeOut',
        onComplete: () => shard.destroy(),
      });
    }
  }

  /** Text that floats up and fades, the same size on screen at any zoom. */
  /** Floating text that rises and fades. `fit`: the camera view to keep it inside (it is nudged in from the edges). */
  floatText(x: number, y: number, label: string, color: string, zoom: number, ms = 900, size = 26, fit?: Phaser.Geom.Rectangle): void {
    const t = this.scene.add
      .text(x, y, label, { fontFamily: FONT_FAMILY, fontSize: `${size}px`, color, stroke: css('ink'), strokeThickness: 5, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(70)
      .setScale(1 / zoom)
      .setResolution(2);
    if (fit) {
      const half = t.width / zoom / 2 + 8 / zoom;
      t.x = Math.max(fit.x + half, Math.min(fit.right - half, x));
    }
    this.scene.tweens.add({ targets: t, y: y - 60 / zoom, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  /**
   * A tail was bitten: amber shards for everyone; for you also floating text. Returns true when it involves you,
   * so the scene can freeze-frame for a moment.
   */
  snip(w: World, e: GameEvent, zoom: number): boolean {
    if (e.kind !== 'snip') return false;
    const mine = e.snakeId === w.playerId || e.victimId === w.playerId;
    this.shards(e.x, e.y, mine);
    if (!mine) return false;
    const victim = w.snakes.find((s) => s.id === e.victimId);
    const pct = victim ? Math.round((e.amount / (victim.mass + e.amount)) * 100) : 15;
    const gain = e.snakeId === w.playerId;
    this.floatText(e.x, e.y - 20, gain ? `+${pct}%` : `-${pct}%`, css(gain ? ROLE.good : ROLE.danger), zoom);
    return true;
  }
}