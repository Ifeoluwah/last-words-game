import * as Phaser from 'phaser';
import { powerFlickering } from '../shared/snake/powerups.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Power, PowerPickup, Snake, World } from '../shared/snake/types.ts';
import { FONT_FAMILY, css, num } from '../shared/theme.ts';
import type { ThemeColor } from '../shared/theme.ts';
import { POWER_TEX } from './powerArt.ts';

const ORB_PX = 22;
const TAU = Math.PI * 2;

type Look = { tex: string; color: ThemeColor; tag: string; explain: string; scale: number; aura: number };
const LOOK: Record<Power, Look> = {
  magnet: { tex: 'magnet', color: 'magnet', tag: 'MAGNET', explain: 'MAGNET · PULL NEARBY FOOD TO YOU', scale: TUNING.magnet.pickupScale, aura: 0.15 },
  blade: { tex: 'apex', color: 'apex', tag: 'APEX', explain: 'APEX · SLICE THROUGH SNAKES', scale: TUNING.blade.pickupScale, aura: 0.2 },
};

const label = (scene: Phaser.Scene, size: number, color: ThemeColor): Phaser.GameObjects.Text =>
  scene.add
    .text(0, 0, '', { fontFamily: FONT_FAMILY, fontSize: `${size}px`, color: css(color), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
    .setOrigin(0.5, 1)
    .setDepth(150)
    .setResolution(2)
    .setVisible(false);

/** One pickup's sprites: the shape, its faint aura, its small name tag and the once-a-round explainer. */
class PickupSprite {
  readonly img: Phaser.GameObjects.Image;
  readonly aura: Phaser.GameObjects.Image;
  readonly tag: Phaser.GameObjects.Text;
  readonly explainer: Phaser.GameObjects.Text;
  /** Seconds the explainer has been up this round; Infinity once it is done for the round. */
  explained = 0;

  constructor(scene: Phaser.Scene, readonly look: Look) {
    this.aura = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(5.8).setTint(num(look.color)).setVisible(false);
    this.img = scene.add.image(0, 0, look.tex).setDepth(6).setVisible(false);
    this.tag = label(scene, 12, look.color).setText(look.tag);
    this.explainer = label(scene, 14, look.color).setText(look.explain);
  }

  hide(): void {
    for (const o of [this.img, this.aura, this.tag, this.explainer]) o.setVisible(false);
  }
}

/**
 * The Magnet and Apex Blade: their pickups on the field (each with a small name tag, and the first time one appears in a
 * round a one-line explainer beside it), and their looks on the player while active: the magnet's violet swirl, the
 * blade's crimson-gold sawtooth and head blades, each with a countdown ring, flickering in the last stretch.
 */
export class PowerView {
  private readonly pickups: Record<Power, PickupSprite>;
  private readonly fx: Phaser.GameObjects.Graphics;
  private world: World | null = null;

  constructor(scene: Phaser.Scene) {
    this.pickups = { magnet: new PickupSprite(scene, LOOK.magnet), blade: new PickupSprite(scene, LOOK.blade) };
    this.fx = scene.add.graphics().setDepth(67);
  }

  update(w: World, time: number, zoom: number, dt: number, playing: boolean): void {
    // A new round: every explainer may show once again.
    if (w !== this.world) {
      this.world = w;
      for (const p of Object.values(this.pickups)) p.explained = 0;
    }
    this.fx.clear();
    this.drawPickup(this.pickups.magnet, w.round.magnet, time, zoom, dt, playing, 'magnet');
    this.drawPickup(this.pickups.blade, w.round.blade, time, zoom, dt, playing, 'blade');
    const me = w.snakes.find((s) => s.id === w.playerId);
    if (!me?.alive) return;
    if (me.magnetLeft > 0) this.magnetAura(me, time, zoom);
    if (me.bladeLeft > 0) this.bladeAura(me, time, zoom);
  }

  private drawPickup(p: PickupSprite, z: PowerPickup | null, time: number, zoom: number, dt: number, playing: boolean, kind: Power): void {
    if (!z) {
      p.hide();
      // Taken or gone before its explainer ran out: it is done for this round.
      if (p.explained > 0) p.explained = Infinity;
      return;
    }
    const size = p.look.scale * ORB_PX;
    const bob = Math.sin(time * 2.2) * 2;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    p.img.setPosition(z.x, z.y + bob).setScale(size / (POWER_TEX * 0.7)).setRotation(kind === 'blade' ? time * 2.4 : 0).setVisible(true);
    p.aura.setPosition(z.x, z.y).setScale((size * 3.2) / 128).setAlpha(p.look.aura + 0.1 * pulse).setVisible(true);
    p.tag.setPosition(z.x, z.y - size * 0.75 - 4 / zoom).setScale(1 / zoom).setAlpha(0.9).setVisible(true);
    if (kind === 'magnet') this.magnetArcs(z.x, z.y + bob, size / (POWER_TEX * 0.7), time);
    if (playing && p.explained < TUNING.pickups.explainSeconds) {
      p.explained += dt;
      const fade = Math.min(1, TUNING.pickups.explainSeconds - p.explained, p.explained * 4);
      p.explainer.setPosition(z.x, z.y - size * 0.75 - 24 / zoom).setScale(1 / zoom).setAlpha(fade).setVisible(true);
      p.tag.setVisible(false);
    } else {
      p.explainer.setVisible(false);
    }
  }

  /** Two tiny pulsing energy arcs between the magnet's pole tips (texture coordinates, tilted 30 degrees like the art). */
  private magnetArcs(x: number, y: number, k: number, time: number): void {
    const tilt = Math.PI / 6;
    const at = (tx: number, ty: number): [number, number] => {
      const rx = tx * Math.cos(tilt) - ty * Math.sin(tilt);
      const ry = tx * Math.sin(tilt) + ty * Math.cos(tilt);
      return [x + rx * k, y + (ry + 2) * k];
    };
    for (let n = 0; n < 2; n++) {
      const phase = Math.sin(time * 9 + n * 2.1);
      this.fx.lineStyle(1.4 * k, num(n === 0 ? 'crisp' : 'magnet'), 0.45 + 0.4 * Math.max(0, phase));
      this.fx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const [px, py] = at(-13 + 26 * u, -21 - Math.sin(u * Math.PI) * (5 + n * 3 + phase * 1.5) + (i % 2 ? 1.2 : -1.2));
        if (i === 0) this.fx.moveTo(px, py);
        else this.fx.lineTo(px, py);
      }
      this.fx.strokePath();
    }
  }

  /** The countdown ring: a full faint circle and a bright arc for the time left. */
  private ring(s: Snake, radius: number, left: number, total: number, color: ThemeColor, zoom: number): void {
    const frac = Math.max(0, Math.min(1, left / (total > 0 ? total : left)));
    this.fx.lineStyle(2 / zoom, num(color), 0.3).strokeCircle(s.x, s.y, radius);
    this.fx.lineStyle(3 / zoom, num('crisp'), 0.9).beginPath();
    this.fx.arc(s.x, s.y, radius, -Math.PI / 2, -Math.PI / 2 + frac * TAU, false);
    this.fx.strokePath();
  }

  private hidden(left: number, time: number): boolean {
    return powerFlickering(left) && Math.floor(time * 16) % 2 === 0;
  }

  /** A faint violet swirl turning around the head, and the countdown ring. */
  private magnetAura(s: Snake, time: number, zoom: number): void {
    if (this.hidden(s.magnetLeft, time)) return;
    const R = Math.max(s.r * 2.5, 32);
    this.fx.fillStyle(num('magnet'), 0.1).fillCircle(s.x, s.y, R);
    for (let i = 0; i < 3; i++) {
      const a = -time * 3 + (i * TAU) / 3;
      this.fx.lineStyle(3 / zoom, num('magnet'), 0.8).beginPath();
      this.fx.arc(s.x, s.y, R * (0.72 + 0.08 * i), a, a + 1.3, false);
      this.fx.strokePath();
    }
    this.ring(s, R, s.magnetLeft, s.magnetTotal, 'magnet', zoom);
  }

  /** A crimson-gold sawtooth spinning around the head, two sharp blades on the head, and the countdown ring. */
  private bladeAura(s: Snake, time: number, zoom: number): void {
    if (this.hidden(s.bladeLeft, time)) return;
    const R = Math.max(s.r * 2.1, 20);
    const hr = Math.max(s.r, 11);
    const teeth = 14;
    const spin = time * 4;
    for (const [color, scale, width] of [['apex', 1, 3], ['apexCore', 0.86, 1.6]] as const) {
      this.fx.lineStyle(width / zoom, num(color), 0.85).beginPath();
      for (let i = 0; i <= teeth * 2; i++) {
        const a = spin + (i * Math.PI) / teeth;
        const r = R * scale * (i % 2 === 0 ? 1 : 0.84);
        if (i === 0) this.fx.moveTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
        else this.fx.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
      }
      this.fx.strokePath();
    }
    // Two sharp blades sweeping forward from the sides of the head.
    for (const side of [-1, 1]) {
      const base = s.angle + side * 1.1;
      const tip = s.angle + side * 0.32;
      const bx = s.x + Math.cos(base) * hr * 0.9;
      const by = s.y + Math.sin(base) * hr * 0.9;
      const tx = s.x + Math.cos(tip) * hr * 2;
      const ty = s.y + Math.sin(tip) * hr * 2;
      const back = s.x + Math.cos(base + side * 0.5) * hr * 0.75;
      const backY = s.y + Math.sin(base + side * 0.5) * hr * 0.75;
      this.fx.fillStyle(num('apex'), 0.95).fillTriangle(bx, by, tx, ty, back, backY);
      this.fx.lineStyle(1.2 / zoom, num('apexCore'), 0.95).lineBetween(bx, by, tx, ty);
    }
    this.ring(s, R * 1.15, s.bladeLeft, s.bladeTotal, 'apex', zoom);
  }
}
