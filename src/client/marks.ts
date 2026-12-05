import * as Phaser from 'phaser';
import { FONT_FAMILY, ROLE, css, num } from '../shared/theme.ts';
import type { Snake, World } from '../shared/snake/types.ts';

const MAX_MARKS = 4;

/**
 * Two kinds of marker on ghost snakes: a gold target (BOUNTY) on ghosts whose owner posted their run, and a red
 * REVENGE arrow on the ghost that killed you last. Everything is redrawn each frame into one Graphics.
 */
export class MarkView {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly labels: Phaser.GameObjects.Text[] = [];

  constructor(scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(63);
    for (let i = 0; i < MAX_MARKS; i++) {
      this.labels.push(
        scene.add
          .text(0, 0, '', { fontFamily: FONT_FAMILY, fontSize: '13px', color: css('white'), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
          .setOrigin(0.5, 1)
          .setDepth(64)
          .setResolution(2)
          .setVisible(false),
      );
    }
  }

  /** Hide every marker (used behind the title screen). */
  hide(): void {
    this.gfx.clear();
    for (const l of this.labels) l.setVisible(false);
  }
  /** `revenge` is the ghost that killed you (if it is still around); `me` is your snake while you are alive. */
  update(w: World, me: Snake | undefined, revenge: Snake | undefined, view: Phaser.Geom.Rectangle, zoom: number, time: number): void {
    const g = this.gfx.clear();
    const k = 1 / zoom;
    let n = 0;
    const label = (text: string, x: number, y: number, color: string): void => {
      const t = this.labels[n++];
      if (t) t.setText(text).setColor(color).setPosition(x, y).setScale(k).setVisible(true);
    };
    for (const s of w.snakes) {
      if (!s.alive || !s.replay?.bounty) continue;
      if (s.x < view.x - 60 || s.x > view.right + 60 || s.y < view.y - 60 || s.y > view.bottom + 60) continue;
      const pulse = 0.6 + 0.4 * Math.sin(time * 6);
      const r = (s.r + 16) + 3 * pulse;
      g.lineStyle(3 * k, num(ROLE.good), 0.9).strokeCircle(s.x, s.y, r);
      g.lineStyle(2 * k, num(ROLE.good), 0.9);
      g.lineBetween(s.x - r - 8 * k, s.y, s.x - r + 8 * k, s.y).lineBetween(s.x + r - 8 * k, s.y, s.x + r + 8 * k, s.y);
      g.lineBetween(s.x, s.y - r - 8 * k, s.x, s.y - r + 8 * k).lineBetween(s.x, s.y + r - 8 * k, s.x, s.y + r + 8 * k);
      label('BOUNTY', s.x, s.y - r - 12 * k, css(ROLE.good));
    }
    if (revenge?.alive && me?.alive) {
      const a = Math.atan2(revenge.y - me.y, revenge.x - me.x);
      const onScreen = revenge.x > view.x && revenge.x < view.right && revenge.y > view.y && revenge.y < view.bottom;
      const pulse = 0.65 + 0.35 * Math.sin(time * 9);
      if (onScreen) {
        g.lineStyle(3 * k, num(ROLE.danger), pulse).strokeCircle(revenge.x, revenge.y, revenge.r + 22);
        label('REVENGE', revenge.x, revenge.y - revenge.r - 26 * k, css(ROLE.danger));
      } else {
        const d = me.r + 80 * k;
        const cx = me.x + Math.cos(a) * d;
        const cy = me.y + Math.sin(a) * d;
        const p = (da: number, len: number): { x: number; y: number } => ({ x: cx + Math.cos(a + da) * len * k, y: cy + Math.sin(a + da) * len * k });
        const tip = p(0, 18);
        const l = p(2.5, 14);
        const r = p(-2.5, 14);
        g.fillStyle(num(ROLE.danger), pulse).fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
        label('REVENGE', cx, cy - 22 * k, css(ROLE.danger));
      }
    }
    for (let i = n; i < this.labels.length; i++) this.labels[i]?.setVisible(false);
  }
}
