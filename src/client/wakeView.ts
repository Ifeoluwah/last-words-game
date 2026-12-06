import * as Phaser from 'phaser';
import { FX, num, snakeColor } from '../shared/theme.ts';
import { skinById } from '../shared/skins.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { MOBILE_FX } from './fx.ts';

type Dot = { img: Phaser.GameObjects.Image; age: number; life: number; size: number; alpha: number };

/**
 * A light particle wake: small soft glows left behind each snake's tail that shrink and fade. One fixed pool of images,
 * so it never allocates while playing; touch screens get a smaller pool and a lower rate.
 */
export class WakeView {
  private readonly dots: Dot[] = [];
  private cursor = 0;
  private readonly owed = new Map<number, number>();
  constructor(scene: Phaser.Scene) {
    const n = MOBILE_FX ? FX.wake.poolMobile : FX.wake.pool;
    for (let i = 0; i < n; i++) {
      const img = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(8.9).setVisible(false);
      this.dots.push({ img, age: 1, life: 1, size: 1, alpha: 0 });
    }
  }
  private colorOf(s: Snake): number {
    const skin = skinById(s.skin);
    return skin.id !== 'default' ? num(skin.glow ?? skin.body[0]) : num(snakeColor(s.colorIndex));
  }
  private spawn(s: Snake): void {
    const d = this.dots[this.cursor];
    this.cursor = (this.cursor + 1) % this.dots.length;
    if (!d) return;
    // Somewhere along the back half of the body, nudged sideways a little.
    const i = Math.max(1, Math.floor(s.segCount * (0.5 + 0.5 * Math.random())) - 1);
    const x = (s.segs[i * 2] ?? s.x) + (Math.random() - 0.5) * s.r;
    const y = (s.segs[i * 2 + 1] ?? s.y) + (Math.random() - 0.5) * s.r;
    d.age = 0;
    d.life = FX.wake.life * (0.7 + 0.6 * Math.random());
    d.size = s.r * FX.wake.size;
    d.alpha = FX.wake.alpha * (s.boosting ? 1.4 : 1);
    d.img.setPosition(x, y).setTint(this.colorOf(s)).setVisible(true);
  }
  update(w: World, view: Phaser.Geom.Rectangle, dt: number): void {
    const rate = MOBILE_FX ? FX.wake.perSecondMobile : FX.wake.perSecond;
    if (dt > 0 && !w.mods.dark) {
      for (const s of w.snakes) {
        if (!s.alive || s.x < view.x - 80 || s.x > view.right + 80 || s.y < view.y - 80 || s.y > view.bottom + 80) continue;
        const owed = (this.owed.get(s.id) ?? Math.random()) + dt * rate * (s.boosting ? 2 : 1);
        const n = Math.floor(owed);
        for (let k = 0; k < n; k++) this.spawn(s);
        this.owed.set(s.id, owed - n);
      }
    }
    for (const d of this.dots) {
      if (!d.img.visible) continue;
      d.age += dt;
      const k = d.age / d.life;
      if (k >= 1) {
        d.img.setVisible(false);
        continue;
      }
      d.img.setAlpha(d.alpha * (1 - k) * (1 - k)).setScale((d.size * (1 - 0.5 * k)) / 128);
    }
  }
}
