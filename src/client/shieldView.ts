import * as Phaser from 'phaser';
import { FONT_FAMILY, css, num } from '../shared/theme.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { World } from '../shared/snake/types.ts';

const LABEL_KEY = 'ss.shieldseen';
const LABEL_SECONDS = 4;
const TEX = 64; // texture size of 'shield'

const seenBefore = (): boolean => {
  try {
    return window.localStorage.getItem(LABEL_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * The Phase Shield: the field pickup (a slowly spinning hexagon) and the translucent shell with a countdown arc that
 * every shielded snake wears, bots included. Drawn fresh every frame from the world; nothing here is simulated.
 */
export class ShieldView {
  private readonly pickup: Phaser.GameObjects.Image;
  private readonly arcs: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private labelDone = seenBefore();
  private labelShown = 0;
  private labelFor: number | null = null;

  constructor(scene: Phaser.Scene) {
    this.pickup = scene.add.image(0, 0, 'shield').setBlendMode(Phaser.BlendModes.ADD).setDepth(6).setVisible(false);
    this.arcs = scene.add.graphics().setDepth(68);
    this.label = scene.add
      .text(0, 0, 'SHIELD \u00b7 PHASE THROUGH SNAKES', { fontFamily: FONT_FAMILY, fontSize: '14px', color: css('phase'), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
      .setOrigin(0.5, 1)
      .setDepth(150)
      .setResolution(2)
      .setVisible(false);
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
    this.arcs.clear();
    const z = w.round.shield;
    if (z) {
      const spin = time * 0.6;
      const pulse = 0.85 + 0.15 * Math.sin(time * 3);
      this.pickup.setPosition(z.x, z.y).setRotation(spin).setScale((TUNING.shield.pickupScale * 22 * pulse) / TEX).setVisible(true);
    } else {
      this.pickup.setVisible(false);
    }

    if (!this.labelDone && playing) {
      if (z && this.labelFor === null) this.labelFor = 0;
      if (this.labelFor !== null) {
        this.labelShown += dt;
        if (!z || this.labelShown > LABEL_SECONDS) {
          this.finishLabel();
        } else {
          this.label.setText('SHIELD \u00b7 PHASE THROUGH SNAKES').setPosition(z.x, z.y - 30 / zoom).setScale(1 / zoom).setAlpha(Math.min(1, LABEL_SECONDS - this.labelShown)).setVisible(true);
        }
      }
    }
    if (this.labelDone || !z) this.label.setVisible(false);

    for (const s of w.snakes) {
      if (!s.alive || s.shieldLeft <= 0) continue;
      const left = s.shieldLeft;
      const total = TUNING.shield.seconds;
      const flicker = left < TUNING.shield.flickerSeconds && Math.floor(time * 14) % 2 === 0;
      if (flicker) continue;
      const frac = Math.max(0, Math.min(1, left / total));
      this.arcs.lineStyle(2 / zoom, num('phase'), 0.55).strokeCircle(s.x, s.y, s.r * 1.35);
      this.arcs.lineStyle(2.5 / zoom, num('phase'), 0.9).beginPath();
      this.arcs.arc(s.x, s.y, s.r + 10 / zoom, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2, false);
      this.arcs.strokePath();
    }
  }
}
