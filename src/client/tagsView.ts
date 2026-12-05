import * as Phaser from 'phaser';
import { FONT_FAMILY, css } from '../shared/theme.ts';
import { alphaForScore } from '../shared/ranking.ts';
import { fromTagCoord } from '../shared/tags.ts';
import type { Grave } from '../shared/types.ts';

const FADE_MS = 3 * 3600 * 1000;

type Item = { tag: Grave; text: Phaser.GameObjects.Text; x: number; y: number };

/**
 * Today's last-words tags as small floating tombstone labels at the spot where each player died.
 * Better-voted tags are brighter, older ones fade. Tapping one calls `onTap` with the screen position.
 */
export class TagsView {
  private items: Item[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onTap: (tag: Grave, screenX: number, screenY: number) => void,
  ) {}

  /** Replace every tag (called at the start of a round). */
  set(tags: readonly Grave[]): void {
    for (const it of this.items) it.text.destroy();
    this.items = tags.slice(0, 30).map((tag) => this.make(tag));
  }

  /** Show a tag right away, for example the one you just left. */
  add(tag: Grave): void {
    this.items = this.items.filter((it) => {
      const same = it.tag.id === tag.id || it.tag.username === tag.username;
      if (same) it.text.destroy();
      return !same;
    });
    this.items.push(this.make(tag));
  }

  private make(tag: Grave): Item {
    const text = this.scene.add
      .text(0, 0, `\u2020 ${tag.text}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: css('lavender'),
        backgroundColor: css('deep'),
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(8)
      .setResolution(2)
      .setInteractive({ useHandCursor: true });
    text.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(tag, p.event instanceof MouseEvent || p.event instanceof TouchEvent ? p.x : p.x, p.y));
    return { tag, text, x: fromTagCoord(tag.x), y: fromTagCoord(tag.y) };
  }

  update(view: Phaser.Geom.Rectangle, zoom: number, visible: boolean, now: number = Date.now()): void {
    for (const it of this.items) {
      const inView = visible && it.x > view.x - 80 && it.x < view.right + 80 && it.y > view.y - 30 && it.y < view.bottom + 60;
      it.text.setVisible(inView);
      if (!inView) continue;
      const age = Math.min(1, Math.max(0, (now - it.tag.createdAt) / FADE_MS));
      it.text.setPosition(it.x, it.y).setScale(1 / zoom).setAlpha(alphaForScore(it.tag.score) * (1 - 0.65 * age));
    }
  }
}
