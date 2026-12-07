import * as Phaser from 'phaser';
import { ROLE, num } from '../shared/theme.ts';
import { ORB } from '../shared/snake/types.ts';
import type { Orb, World } from '../shared/snake/types.ts';
import { lit } from './darkView.ts';

const TEX = 32;

/** One image per orb that is on screen. Orbs outside the view are hidden; orbs that are gone are destroyed. */
export class OrbView {
  private readonly images = new Map<number, Phaser.GameObjects.Image>();

  constructor(private readonly scene: Phaser.Scene) {}

  /** Colour of the player's snake while their ghost is reclaiming; their own death orbs glow in it. */
  mine: { id: number; tint: number } | null = null;
  /** Lights Out: orbs show only near a snake's light. */
  lights: { x: number; y: number }[] | null = null;

  private look(o: Orb, time: number): { tint: number; scale: number; alpha: number } {
    if (this.mine && o.owner === this.mine.id) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 9 + o.id);
      return { tint: this.mine.tint, scale: (1.3 + Math.min(1, o.v / 6)) * (0.9 + 0.4 * pulse), alpha: 0.9 + 0.1 * pulse };
    }
    if (o.kind === ORB.LOOT) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 7 + o.id);
      // Loot from a snake the Apex Blade sliced is gold.
      return { tint: num(o.gold ? 'apexCore' : ROLE.good), scale: (0.9 + Math.min(1, o.v / 6)) * (0.85 + 0.35 * pulse), alpha: 0.85 + 0.15 * pulse };
    }
    // Ordinary food (boost and lunge drops included): a little larger and fully bright, so its soft glow shows on the dark floor.
    return { tint: num(o.v >= 2 ? ROLE.food[1] : ROLE.food[0]), scale: 0.62 + Math.min(0.5, o.v * 0.12), alpha: 1 };
  }

  update(w: World, view: Phaser.Geom.Rectangle, time: number): void {
    const live = new Set<number>();
    for (const o of w.orbs) {
      live.add(o.id);
      const inView = o.x > view.x - 20 && o.x < view.right + 20 && o.y > view.y - 20 && o.y < view.bottom + 20;
      let img = this.images.get(o.id);
      if (!inView) {
        img?.setVisible(false);
        continue;
      }
      if (!img) {
        img = this.scene.add.image(0, 0, 'orb').setBlendMode(Phaser.BlendModes.ADD).setDepth(5);
        this.images.set(o.id, img);
      }
      const l = this.look(o, time);
      const glow = this.lights ? lit(this.lights, o.x, o.y) : 1;
      if (glow < 0.03) {
        img.setVisible(false);
        continue;
      }
      l.alpha *= glow;
      img.setPosition(o.x, o.y).setScale((l.scale * 22) / TEX).setTint(l.tint).setAlpha(l.alpha).setVisible(true);
    }
    for (const [id, img] of this.images) {
      if (!live.has(id)) {
        img.destroy();
        this.images.delete(id);
      }
    }
  }
}
