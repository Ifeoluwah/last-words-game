import * as Phaser from 'phaser';
import { liveSnakes } from '../shared/snake/liveWorld.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { FONT_FAMILY, css, num } from '../shared/theme.ts';

/** Gap between the arrow and the edge of the screen, in screen pixels. */
const EDGE_PX = 34;

/**
 * Your friend in a friend match: a small arrow at the edge of the screen pointing to them while they are off-screen
 * (with their name), and in Co-op a matching ring under both heads so you can tell your partner at a glance.
 */
export class FriendView {
  private readonly arrow: Phaser.GameObjects.Graphics;
  private readonly rings: Phaser.GameObjects.Graphics;
  private readonly name: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    // Rings under every snake's body (snakes start at depth 10), the arrow over everything in the world.
    this.rings = scene.add.graphics().setDepth(9.5);
    this.arrow = scene.add.graphics().setDepth(150);
    this.name = scene.add
      .text(0, 0, '', { fontFamily: FONT_FAMILY, fontSize: '11px', color: css('friend'), stroke: css('ink'), strokeThickness: 3, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(150)
      .setResolution(2)
      .setVisible(false);
  }

  update(w: World, me: Snake | undefined, view: Phaser.Geom.Rectangle, zoom: number, time: number, active: boolean, coop: boolean): void {
    this.arrow.clear();
    this.rings.clear();
    const friend = active ? liveSnakes(w).find((s) => s.alive) : undefined;
    if (!friend) {
      this.name.setVisible(false);
      return;
    }
    if (coop) {
      const pulse = 0.55 + 0.2 * Math.sin(time * 3);
      for (const s of [me, friend]) {
        if (!s?.alive) continue;
        const r = Math.max(s.r * 1.9, 14);
        this.rings.fillStyle(num('friend'), 0.12).fillCircle(s.x, s.y, r);
        this.rings.lineStyle(2.5 / zoom, num('friend'), pulse).strokeCircle(s.x, s.y, r);
      }
    }
    const k = 1 / zoom;
    const inset = EDGE_PX * k;
    const inner = new Phaser.Geom.Rectangle(view.x + inset, view.y + inset, view.width - inset * 2, view.height - inset * 2);
    if (inner.contains(friend.x, friend.y)) {
      this.name.setVisible(false);
      return;
    }
    // From the middle of the screen toward your friend, stopped at the inset edge.
    const cx = view.centerX;
    const cy = view.centerY;
    const a = Math.atan2(friend.y - cy, friend.x - cx);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const tx = dx === 0 ? Infinity : (inner.width / 2) / Math.abs(dx);
    const ty = dy === 0 ? Infinity : (inner.height / 2) / Math.abs(dy);
    const d = Math.min(tx, ty);
    const x = cx + dx * d;
    const y = cy + dy * d;
    const size = 11 * k;
    const tip = { x: x + dx * size, y: y + dy * size };
    const l = { x: x + Math.cos(a + 2.5) * size, y: y + Math.sin(a + 2.5) * size };
    const r = { x: x + Math.cos(a - 2.5) * size, y: y + Math.sin(a - 2.5) * size };
    this.arrow.fillStyle(num('ink'), 0.6).fillCircle(x, y, size * 1.25);
    this.arrow.fillStyle(num('friend'), 0.95).fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
    // The name sits on the screen side of the arrow, so it never runs off the edge.
    this.name
      .setText(friend.name)
      .setPosition(x - dx * size * 2.6, y - dy * size * 2.6)
      .setScale(k)
      .setVisible(true);
  }
}
