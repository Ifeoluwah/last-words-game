import * as Phaser from 'phaser';
import { FONT_FAMILY, ROLE, css, num, snakeColor } from '../shared/theme.ts';
import { HEAD_VISUAL } from '../shared/snake/constants.ts';
import { seen } from './darkView.ts';
import { tailStart } from '../shared/snake/hit.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { isProtected } from '../shared/snake/world.ts';

const SEG = 32; // texture size of 'seg'
const TAPER_SEGS = 12;

type Visual = {
  outline: Phaser.GameObjects.Image[];
  body: Phaser.GameObjects.Image[];
  used: number;
  head: Phaser.GameObjects.Image;
  eyes: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  /** The lit end of the fuse: a soft amber glow on the tail tip. */
  tip: Phaser.GameObjects.Image;
  /** A small near-white core inside the tip glow, so the weak spot is the brightest thing on the snake. */
  tipCore: Phaser.GameObjects.Image;
  /** Soft neon halos along the body. */
  halo: Phaser.GameObjects.Image[];
  label: Phaser.GameObjects.Text;
};

const lighten = (hex: number, f: number): number => {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const m = (c: number): number => Math.round(c + (255 - c) * f);
  return (m(r) << 16) | (m(g) << 8) | m(b);
};

/**
 * Draws every snake from pools of images: a dark outline layer under a coloured body layer, so overlapping
 * snakes stay readable. Nothing here is simulated; it only reads the world.
 */
export class SnakeView {
  private readonly visuals = new Map<number, Visual>();
  private readonly crown: Phaser.GameObjects.Image;
  private readonly champCrown: Phaser.GameObjects.Image;
  private readonly champGlow: Phaser.GameObjects.Image;
  /** Name (as shown on the snake) of yesterday's champion, who wears the big gold crown. */
  championName: string | null = null;
  /** Your snake while you are on your last life: it pulses red. */
  lastLifeId: number | null = null;
  /** Lights Out: other snakes fade out with distance from this point (you). Their head glow still shows a little. */
  darkFrom: { x: number; y: number } | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.crown = scene.add.image(0, 0, 'crown').setDepth(60).setVisible(false);
    this.champCrown = scene.add.image(0, 0, 'crown').setDepth(62).setVisible(false);
    this.champGlow = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(61).setTint(num(ROLE.good)).setVisible(false);
  }

  private create(s: Snake): Visual {
    const base = 10 + (s.id % 90) * 0.01;
    return {
      outline: [],
      body: [],
      used: 0,
      head: this.scene.add.image(0, 0, 'seg').setDepth(base + 0.006),
      eyes: this.scene.add.image(0, 0, 'eyes').setDepth(base + 0.007),
      glow: this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(3),
      halo: [],
      tipCore: this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(base + 0.009).setTint(lighten(num(ROLE.weak), 0.75)),
      tip: this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(base + 0.008).setTint(num(ROLE.weak)),
      label: this.scene.add
        .text(0, 0, s.name, { fontFamily: FONT_FAMILY, fontSize: '14px', color: css('white'), stroke: css('ink'), strokeThickness: 3 })
        .setOrigin(0.5, 1)
        .setDepth(61),
    };
  }

  private hide(v: Visual): void {
    for (let i = 0; i < v.used; i++) {
      v.outline[i]?.setVisible(false);
      v.body[i]?.setVisible(false);
    }
    v.used = 0;
    v.head.setVisible(false);
    v.eyes.setVisible(false);
    v.glow.setVisible(false);
    v.tip.setVisible(false);
    v.tipCore.setVisible(false);
    for (const h of v.halo) h.setVisible(false);
    v.label.setVisible(false);
  }

  update(w: World, view: Phaser.Geom.Rectangle, zoom: number, leaderId: number | null): void {
    this.crown.setVisible(false);
    this.champCrown.setVisible(false);
    this.champGlow.setVisible(false);
    for (const s of w.snakes) {
      let v = this.visuals.get(s.id);
      if (!v) {
        v = this.create(s);
        this.visuals.set(s.id, v);
      }
      if (!s.alive) {
        this.hide(v);
        continue;
      }
      this.draw(w, s, v, view, zoom);
      if (this.championName !== null && s.name === this.championName) {
        const y = s.y - s.r - 44 / zoom;
        this.champCrown.setVisible(true).setPosition(s.x, y).setScale(1.2 / zoom + 0.5);
        this.champGlow.setVisible(true).setPosition(s.x, y).setScale(1.6 / zoom).setAlpha(0.55);
      }
      if (s.id === leaderId) {
        this.crown.setVisible(true).setPosition(s.x, s.y - s.r - 36 / zoom).setScale(1 / zoom + 0.35);
      }
    }
  }

  private draw(w: World, s: Snake, v: Visual, view: Phaser.Geom.Rectangle, zoom: number): void {
    const color = num(snakeColor(s.colorIndex));
    const base = 10 + (s.id % 90) * 0.01;
    const blink = isProtected(w, s) && Math.floor(w.round.t * 8) % 2 === 0;
    const alpha = blink ? 0.3 : s.kind === 'ghost' ? 0.8 : 1;
    const margin = s.r + 12;
    const stride = s.r > 11 ? 2 : 1;
    const rim = num(s.kind === 'player' ? 'ink' : ROLE.danger);
    // Last life: a slow red pulse in the glow and halos.
    const danger = this.lastLifeId === s.id;
    const throb = danger ? 0.5 + 0.5 * Math.sin(w.round.t * 5) : 0;
    const glowColor = danger ? num(ROLE.danger) : color;
    const fuseFrom = tailStart(s);
    const fuse = 0.7 + 0.3 * Math.sin(w.round.t * 11 + s.id);
    let used = 0;
    let halos = 0;
    for (let i = stride; i < s.segCount; i += stride) {
      const x = s.segs[i * 2] ?? 0;
      const y = s.segs[i * 2 + 1] ?? 0;
      if (x < view.x - margin || x > view.right + margin || y < view.y - margin || y > view.bottom + margin) continue;
      const taper = Math.min(1, 0.4 + (0.6 * (s.segCount - 1 - i)) / TAPER_SEGS);
      const d = (s.r * 2 * taper) / SEG;
      const vis = this.darkFrom && s.kind !== 'player' ? seen(this.darkFrom, x, y) : 1;
      if (vis < 0.03) continue;
      let o = v.outline[used];
      let b = v.body[used];
      if (!o || !b) {
        o = this.scene.add.image(0, 0, 'seg').setDepth(base);
        b = this.scene.add.image(0, 0, 'seg').setDepth(base + 0.004);
        v.outline.push(o);
        v.body.push(b);
      }
      // Enemy bodies are deadly, so they get a red rim. Yours is dark.
      o.setTint(rim).setPosition(x, y).setScale(d + (s.kind === 'player' ? 5 : 7) / SEG).setAlpha(alpha * vis).setVisible(true);
      const lit = i >= fuseFrom;
      if (i % 6 === 0) {
        let hl = v.halo[halos];
        if (!hl) {
          hl = this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 0.5);
          v.halo.push(hl);
        }
        hl.setPosition(x, y).setScale((s.r * 4.2) / 128).setTint(danger ? glowColor : color).setAlpha((0.2 + 0.2 * throb) * vis * alpha).setVisible(true);
        halos++;
      }
      b.setPosition(x, y).setScale(d).setTint(lit ? lighten(num(ROLE.weak), i >= s.segCount - 3 ? 0.7 : 0.3) : color).setAlpha((lit ? alpha * fuse : alpha) * vis).setVisible(true);
      used++;
    }
    for (let i = used; i < v.used; i++) {
      v.outline[i]?.setVisible(false);
      v.body[i]?.setVisible(false);
    }
    v.used = used;
    for (let k = halos; k < v.halo.length; k++) v.halo[k]?.setVisible(false);

    const ex = s.segs[(s.segCount - 1) * 2] ?? s.x;
    const ey = s.segs[(s.segCount - 1) * 2 + 1] ?? s.y;
    const tv = this.darkFrom && s.kind !== 'player' ? seen(this.darkFrom, ex, ey) : 1;
    v.tip.setPosition(ex, ey).setScale((s.r * 7) / 128).setAlpha(alpha * fuse * tv).setVisible(tv > 0.03);
    v.tipCore.setPosition(ex, ey).setScale((s.r * 2.6) / 128).setAlpha(alpha * tv * (0.75 + 0.25 * fuse)).setVisible(tv > 0.03);
    const hv = this.darkFrom && s.kind !== 'player' ? seen(this.darkFrom, s.x, s.y) : 1;
    const hd = (s.r * 2 * HEAD_VISUAL) / SEG;
    v.head.setPosition(s.x, s.y).setScale(hd).setTint(lighten(color, 0.25)).setAlpha(alpha * hv).setVisible(hv > 0.03);
    v.eyes.setPosition(s.x, s.y).setScale(hd).setRotation(s.angle).setAlpha(alpha * hv).setVisible(hv > 0.03);
    v.glow
      .setPosition(s.x, s.y)
      .setScale((s.r * (s.boosting ? 15 : 12)) / 128)
      .setTint(glowColor)
      .setAlpha((danger ? 0.2 * throb : 0) + (s.boosting ? 0.7 : 0.42) * Math.max(hv, this.darkFrom ? 0.6 : 0))
      .setVisible(true);
    v.label
      .setText(s.kind === 'player' ? 'YOU' : s.name)
      .setPosition(s.x, s.y - s.r - 8 / zoom)
      .setScale(1 / zoom)
      .setVisible(hv > 0.5);
  }
}
