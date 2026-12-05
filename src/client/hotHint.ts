import * as Phaser from 'phaser';
import { FONT_FAMILY, ROLE, css, num } from '../shared/theme.ts';
import type { Snake, World } from '../shared/snake/types.ts';

const KEY = 'ss.hotseen';
const MAX_SECONDS = 10;

const seenBefore = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

/** The first time a Hot Zone opens, an arrow by your snake points to it with "2X HOT ZONE". Gone once you step in or after 10 s. */
export class HotZoneHint {
  private readonly arrow: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private done = seenBefore();
  private shown = 0;

  constructor(scene: Phaser.Scene) {
    this.arrow = scene.add.graphics().setDepth(150);
    this.text = scene.add
      .text(0, 0, '2X HOT ZONE', { fontFamily: FONT_FAMILY, fontSize: '15px', color: css(ROLE.good), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
      .setOrigin(0.5, 1)
      .setDepth(150)
      .setResolution(2)
      .setVisible(false);
  }

  private finish(): void {
    this.done = true;
    try {
      window.localStorage.setItem(KEY, '1');
    } catch {
      // Private mode: it may show once more next visit.
    }
  }

  update(w: World, me: Snake | undefined, zoom: number, dt: number, playing: boolean): void {
    const z = w.round.hot;
    this.arrow.clear();
    if (this.done || !z || !playing || !me?.alive) {
      this.text.setVisible(false);
      return;
    }
    const dist = Math.hypot(z.x - me.x, z.y - me.y);
    if (dist < z.r) {
      this.finish();
      this.text.setVisible(false);
      return;
    }
    this.shown += dt;
    if (this.shown > MAX_SECONDS) {
      this.finish();
      this.text.setVisible(false);
      return;
    }
    const a = Math.atan2(z.y - me.y, z.x - me.x);
    const k = 1 / zoom;
    const cx = me.x + Math.cos(a) * (me.r + 70 * k);
    const cy = me.y + Math.sin(a) * (me.r + 70 * k);
    const pulse = 0.7 + 0.3 * Math.sin(this.shown * 8);
    const tip = { x: cx + Math.cos(a) * 16 * k, y: cy + Math.sin(a) * 16 * k };
    const l = { x: cx + Math.cos(a + 2.4) * 14 * k, y: cy + Math.sin(a + 2.4) * 14 * k };
    const r = { x: cx + Math.cos(a - 2.4) * 14 * k, y: cy + Math.sin(a - 2.4) * 14 * k };
    this.arrow.fillStyle(num(ROLE.good), pulse).fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
    this.text.setVisible(true).setPosition(cx, cy - 22 * k).setScale(k).setAlpha(pulse);
  }
}
