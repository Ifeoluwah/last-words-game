import * as Phaser from 'phaser';
import { EMOTES } from '../shared/live.ts';
import type { World } from '../shared/snake/types.ts';
import { FONT_FAMILY, css } from '../shared/theme.ts';

const LIFE = 1.8;
const MAX_ACTIVE = 12;

type Active = { text: Phaser.GameObjects.Text; snakeId: number; age: number };

/** Quick reactions that float up from a snake's head and fade. Yours and other players'. */
export class EmoteView {
  private readonly active: Active[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  show(snakeId: number, index: number): void {
    const label = EMOTES[index];
    if (!label) return;
    // One at a time per snake, and never a pile-up on screen.
    const same = this.active.findIndex((a) => a.snakeId === snakeId);
    if (same >= 0) this.active.splice(same, 1)[0]?.text.destroy();
    if (this.active.length >= MAX_ACTIVE) this.active.shift()?.text.destroy();
    const text = this.scene.add
      .text(0, 0, label, { fontFamily: FONT_FAMILY, fontSize: '30px', color: css('white'), stroke: css('ink'), strokeThickness: 5, fontStyle: 'bold' })
      .setOrigin(0.5, 1)
      .setDepth(65)
      .setResolution(2);
    this.active.push({ text, snakeId, age: 0 });
  }

  update(w: World, zoom: number, dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      if (!a) continue;
      a.age += dt;
      const s = w.snakes.find((o) => o.id === a.snakeId);
      if (a.age > LIFE || !s) {
        a.text.destroy();
        this.active.splice(i, 1);
        continue;
      }
      const k = a.age / LIFE;
      const pop = a.age < 0.15 ? 0.6 + (a.age / 0.15) * 0.4 : 1;
      a.text
        .setPosition(s.x, s.y - s.r - (46 + 40 * k) / zoom)
        .setScale(pop / zoom)
        .setAlpha(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3)
        .setVisible(s.alive || w.ghost !== null);
    }
  }

  clear(): void {
    for (const a of this.active) a.text.destroy();
    this.active.length = 0;
  }
}
