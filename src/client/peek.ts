import { css } from '../shared/theme.ts';
import * as Phaser from 'phaser';
import type { GraveLayer } from './graves.ts';

const PEEK_RADIUS = 32;

/** Speech bubble for the nearest grave within ~32 px of the player. No hover needed. */
export class Peek {
  private readonly text: Phaser.GameObjects.Text;
  private key = '';

  constructor(
    scene: Phaser.Scene,
    private readonly layer: GraveLayer,
    private readonly width: number,
  ) {
    this.text = scene.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: css('white'),
        backgroundColor: css('deep'),
        padding: { x: 6, y: 4 },
        align: 'center',
        wordWrap: { width: 220 },
      })
      .setOrigin(0.5, 1)
      .setDepth(10)
      .setVisible(false);
  }

  update(px: number, py: number): void {
    const cell = this.layer.cellAt(px, py - 8, PEEK_RADIUS);
    const best = cell?.graves[0];
    if (!cell || !best) {
      if (this.key !== '') this.text.setVisible(false);
      this.key = '';
      return;
    }
    const key = `${cell.key}|${best.id}|${best.score}|${cell.graves.length}`;
    if (key === this.key) return;
    this.key = key;
    const more = cell.graves.length > 1 ? `  (+${cell.graves.length - 1} more)` : '';
    this.text.setText(`“${best.text}”${more}`).setVisible(true);
    const half = this.text.width / 2;
    this.text.setPosition(Math.max(half + 4, Math.min(this.width - half - 4, cell.x)), Math.max(this.text.height + 4, cell.y - 34));
  }

  hide(): void {
    this.key = '';
    this.text.setVisible(false);
  }
}
