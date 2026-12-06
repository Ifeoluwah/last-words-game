import * as Phaser from 'phaser';
import { FONT_FAMILY, css, num } from '../shared/theme.ts';
import { shieldRapidFlicker } from '../shared/snake/shield.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { World } from '../shared/snake/types.ts';

const EXPLAIN_KEY = 'ss.shieldseen';
const EXPLAIN_SECONDS = 4;
const TEX = 64; // texture size of 'shield'

const seenBefore = (): boolean => {
  try {
    return window.localStorage.getItem(EXPLAIN_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * The Phase Shield: the field pickup (a shiny spinning hexagon with a glint sweep and a pulsing halo, tagged
 * "SHIELD" whenever it is on screen) and the big, unmistakable cyan bubble every shielded snake wears, bots
 * included. Drawn fresh every frame from the world; nothing here is simulated.
 */
export class ShieldView {
  private readonly pickup: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly glint: Phaser.GameObjects.Graphics;
  private readonly tag: Phaser.GameObjects.Text;
  private readonly bubbles: Phaser.GameObjects.Graphics;
  private readonly explainer: Phaser.GameObjects.Text;
  private explainerDone = seenBefore();
  private explainerShown = 0;
  private explainerFor: number | null = null;

  constructor(scene: Phaser.Scene) {
    this.pickup = scene.add.image(0, 0, 'shield').setBlendMode(Phaser.BlendModes.ADD).setDepth(6).setVisible(false);
    this.halo = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(5.8).setTint(num('phase')).setVisible(false);
    this.glint = scene.add.graphics().setDepth(6.1);
    this.tag = scene.add
      .text(0, 0, 'SHIELD', { fontFamily: FONT_FAMILY, fontSize: '13px', color: css('phase'), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
      .setOrigin(0.5, 1)
      .setDepth(150)
      .setResolution(2)
      .setVisible(false);
    this.bubbles = scene.add.graphics().setDepth(68);
    this.explainer = scene.add
      .text(0, 0, 'SHIELD \u00b7 PHASE THROUGH SNAKES', { fontFamily: FONT_FAMILY, fontSize: '14px', color: css('phase'), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
      .setOrigin(0.5, 1)
      .setDepth(150)
      .setResolution(2)
      .setVisible(false);
  }

  private finishExplainer(): void {
    this.explainerDone = true;
    try {
      window.localStorage.setItem(EXPLAIN_KEY, '1');
    } catch {
      // Private mode: it may show once more next visit.
    }
  }

  update(w: World, time: number, zoom: number, dt: number, playing: boolean): void {
    this.glint.clear();
    this.bubbles.clear();
    const z = w.round.shield;
    if (z) {
      const spin = time * 0.6;
      const pulse = 0.85 + 0.15 * Math.sin(time * 3);
      const scale = (TUNING.shield.pickupScale * 22 * pulse) / TEX;
      this.pickup.setPosition(z.x, z.y).setRotation(spin).setScale(scale).setVisible(true);
      // A strong pulsing outer halo, well bigger than the hexagon itself.
      const haloPulse = 0.6 + 0.4 * Math.sin(time * TUNING.shield.bubblePulseSpeed);
      this.halo.setPosition(z.x, z.y).setScale((TUNING.shield.pickupScale * 70 * (0.8 + 0.3 * haloPulse)) / 128).setAlpha(0.35 + 0.25 * haloPulse).setVisible(true);
      // A specular glint: a short bright arc that sweeps around the hexagon's facets.
      const sweep = (time * 1.4) % (Math.PI * 2);
      const r = TUNING.shield.pickupScale * 11 * scale * (TEX / 22);
      this.glint.lineStyle(3 / zoom, num('white'), 0.85).beginPath();
      this.glint.arc(z.x, z.y, r, sweep, sweep + 0.9, false);
      this.glint.strokePath();
      // A crisp tag floats above it whenever it is on screen.
      this.tag.setPosition(z.x, z.y - 26 / zoom).setScale(1 / zoom).setAlpha(0.9).setVisible(true);
    } else {
      this.pickup.setVisible(false);
      this.halo.setVisible(false);
      this.tag.setVisible(false);
    }

    if (!this.explainerDone && playing) {
      if (z && this.explainerFor === null) this.explainerFor = 0;
      if (this.explainerFor !== null) {
        this.explainerShown += dt;
        if (!z || this.explainerShown > EXPLAIN_SECONDS) {
          this.finishExplainer();
        } else {
          this.explainer.setText('SHIELD \u00b7 PHASE THROUGH SNAKES').setPosition(z.x, z.y - 46 / zoom).setScale(1 / zoom).setAlpha(Math.min(1, EXPLAIN_SECONDS - this.explainerShown)).setVisible(true);
        }
      }
    }
    if (this.explainerDone || !z) this.explainer.setVisible(false);

    for (const s of w.snakes) {
      if (!s.alive || s.shieldLeft <= 0) continue;
      const left = s.shieldLeft;
      const total = s.shieldTotal > 0 ? s.shieldTotal : left;
      const rapid = shieldRapidFlicker(s);
      const flicker = left < TUNING.shield.flickerSeconds && Math.floor(time * (rapid ? 20 : 14)) % 2 === 0;
      if (flicker) continue;
      const frac = Math.max(0, Math.min(1, left / total));
      const bubbleR = s.r * TUNING.shield.bubbleScale;
      const pulse = 0.75 + 0.25 * Math.sin(time * TUNING.shield.bubblePulseSpeed + s.id);
      // The big, unmistakable bubble: a translucent cyan fill and a bright pulsing border.
      this.bubbles.fillStyle(num('phase'), TUNING.shield.bubbleFillAlpha).fillCircle(s.x, s.y, bubbleR);
      this.bubbles.lineStyle((TUNING.shield.bubbleBorderWidth + (rapid ? 1 : 0)) / zoom, num('phase'), 0.55 + 0.35 * pulse).strokeCircle(s.x, s.y, bubbleR);
      // The countdown arc rides the bubble's edge.
      this.bubbles.lineStyle(3 / zoom, num('white'), 0.9).beginPath();
      this.bubbles.arc(s.x, s.y, bubbleR, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2, false);
      this.bubbles.strokePath();
    }
  }
}
