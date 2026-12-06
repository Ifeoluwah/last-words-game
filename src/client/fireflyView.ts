import * as Phaser from 'phaser';
import { FONT_FAMILY, css, num } from '../shared/theme.ts';
import { fireflyFlickering } from '../shared/snake/firefly.ts';
import type { World } from '../shared/snake/types.ts';

const LABEL_KEY = 'ss.fireflyseen';
const LABEL_SECONDS = 4;
const TEX = 32; // texture size of 'firefly'

type Visual = { spark: Phaser.GameObjects.Image; trail: Phaser.GameObjects.Image[] };

const seenBefore = (): boolean => {
  try {
    return window.localStorage.getItem(LABEL_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Neon Fireflies: small lime-green sparkles that drift slowly, easy to catch. Drawn fresh every frame from the
 * world; nothing here is simulated. A short fading trail follows each one, and the first one a player sees gets a
 * one-time label.
 */
export class FireflyView {
  private readonly visuals = new Map<number, Visual>();
  private readonly label: Phaser.GameObjects.Text;
  private labelDone = seenBefore();
  private labelShown = 0;
  private labelFor: number | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.label = scene.add
      .text(0, 0, 'FIREFLY \u00b7 GRAB IT FAST', { fontFamily: FONT_FAMILY, fontSize: '14px', color: css('firefly'), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
      .setOrigin(0.5, 1)
      .setDepth(150)
      .setResolution(2)
      .setVisible(false);
  }

  private create(): Visual {
    const spark = this.scene.add.image(0, 0, 'firefly').setBlendMode(Phaser.BlendModes.ADD).setDepth(6);
    const trail: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < 4; i++) trail.push(this.scene.add.image(0, 0, 'firefly').setBlendMode(Phaser.BlendModes.ADD).setDepth(5.9).setVisible(false));
    return { spark, trail };
  }

  private finishLabel(): void {
    this.labelDone = true;
    try {
      window.localStorage.setItem(LABEL_KEY, '1');
    } catch {
      // Private mode: it may show once more next visit.
    }
  }

  update(w: World, time: number, zoom: number, dt: number, playing: boolean): void {
    const live = new Set<number>();
    for (const f of w.fireflies) {
      live.add(f.id);
      let v = this.visuals.get(f.id);
      if (!v) {
        v = this.create();
        this.visuals.set(f.id, v);
      }
      const flicker = fireflyFlickering(w, f) && Math.floor(time * 11) % 2 === 0;
      const flutter = 0.75 + 0.25 * Math.sin(time * 9 + f.id);
      const visible = !flicker;
      v.spark.setPosition(f.x, f.y).setScale((9 * flutter) / TEX).setTint(num('firefly')).setRotation(time * 2 + f.id).setAlpha(0.85).setVisible(visible);
      for (let i = 0; i < v.trail.length; i++) {
        const back = (i + 1) * 5;
        const tx = f.x - Math.cos(f.angle) * back;
        const ty = f.y - Math.sin(f.angle) * back;
        v.trail[i]?.setPosition(tx, ty).setScale((5 - i) / TEX).setTint(num('firefly')).setAlpha(visible ? 0.22 - i * 0.04 : 0).setVisible(visible);
      }
    }
    for (const [id, v] of this.visuals) {
      if (live.has(id)) continue;
      v.spark.destroy();
      for (const t of v.trail) t.destroy();
      this.visuals.delete(id);
    }

    if (!this.labelDone && playing) {
      const target = w.fireflies[0];
      if (target && this.labelFor === null) this.labelFor = target.id;
      const f = this.labelFor !== null ? w.fireflies.find((o) => o.id === this.labelFor) : undefined;
      if (this.labelFor !== null) {
        this.labelShown += dt;
        if (!f || this.labelShown > LABEL_SECONDS) {
          this.finishLabel();
        } else {
          this.label.setPosition(f.x, f.y - 24 / zoom).setScale(1 / zoom).setAlpha(Math.min(1, LABEL_SECONDS - this.labelShown)).setVisible(true);
        }
      }
    }
    if (this.labelDone || w.fireflies.length === 0) this.label.setVisible(false);
  }
}
