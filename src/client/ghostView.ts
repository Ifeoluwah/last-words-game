import * as Phaser from 'phaser';
import { FONT_FAMILY, css, num, snakeColor } from '../shared/theme.ts';
import type { ThemeColor } from '../shared/theme.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Ghost } from '../shared/snake/types.ts';

const AFTER = 6;

/** The see-through ghost you steer after dying: afterimages, a countdown ring and a progress arc toward the orbs you need. */
export class GhostView {
  private readonly head: Phaser.GameObjects.Image;
  private readonly after: Phaser.GameObjects.Image[] = [];
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly trail: { x: number; y: number }[] = [];

  constructor(scene: Phaser.Scene) {
    this.head = scene.add.image(0, 0, 'seg').setDepth(60).setAlpha(0.55).setVisible(false);
    for (let i = 0; i < AFTER; i++) this.after.push(scene.add.image(0, 0, 'seg').setDepth(59).setVisible(false));
    this.ring = scene.add.graphics().setDepth(61);
    this.label = scene.add
      .text(0, 0, '', { fontFamily: FONT_FAMILY, fontSize: '15px', color: css('white'), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
      .setOrigin(0.5, 0)
      .setDepth(62)
      .setResolution(2)
      .setVisible(false);
  }

  update(g: Ghost | null, colorIndex: number, time: number): void {
    if (!g) {
      this.head.setVisible(false);
      this.ring.clear();
      this.label.setVisible(false);
      for (const a of this.after) a.setVisible(false);
      this.trail.length = 0;
      return;
    }
    const color: ThemeColor = snakeColor(colorIndex);
    const tint = num(color);
    const r = 22;
    this.trail.unshift({ x: g.x, y: g.y });
    if (this.trail.length > AFTER * 3) this.trail.length = AFTER * 3;
    this.after.forEach((img, i) => {
      const p = this.trail[(i + 1) * 3 - 1];
      img.setVisible(!!p);
      if (p) img.setPosition(p.x, p.y).setTint(tint).setAlpha(0.32 * (1 - i / AFTER)).setScale(((r * 2) / 32) * (1 - i * 0.07));
    });
    const wobble = 1 + 0.06 * Math.sin(time * 14);
    this.head.setVisible(true).setPosition(g.x, g.y).setTint(tint).setScale(((r * 2) / 32) * wobble);
    const frac = Math.max(0, g.left / TUNING.reclaim.seconds);
    const urgent = frac < 0.35;
    const ringColor = num(urgent ? 'white' : 'cyan');
    this.ring.clear();
    this.ring.lineStyle(5, ringColor, 0.9);
    this.ring.beginPath();
    this.ring.arc(g.x, g.y, r + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac, false);
    this.ring.strokePath();
    const prog = Math.min(1, g.got / g.need);
    this.ring.lineStyle(4, num('lime'), 0.95);
    this.ring.beginPath();
    this.ring.arc(g.x, g.y, r + 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog, false);
    this.ring.strokePath();
    this.label.setVisible(true).setPosition(g.x, g.y + r + 30).setText(`GRAB YOUR ORBS  ${Math.round(prog * 100)}%`);
  }
}
