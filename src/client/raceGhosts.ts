import * as Phaser from 'phaser';
import type { GhostRun } from '../shared/api.ts';
import type { Rival } from '../shared/race.ts';
import { decodePath, heightOf, pathAt } from '../shared/run.ts';
import type { Sample } from '../shared/run.ts';
import { FONT_FAMILY, css, num } from '../shared/theme.ts';
import type { ThemeColor } from '../shared/theme.ts';
import type { LevelConfig } from '../shared/types.ts';
import { burst } from './fx.ts';

const TINTS: ThemeColor[] = ['mint', 'lilac', 'candle', 'ember', 'lavender', 'teal', 'moss', 'blood', 'white'];
const SCALE = 1.5;

type Rival_ = {
  run: GhostRun;
  path: Sample[];
  color: ThemeColor;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  lastX: number;
  state: 'running' | 'dead' | 'finished';
};

/** Recorded rivals: see-through silhouettes with names that replay a stored path in step with the player. No collisions. */
export class RaceGhosts {
  private readonly rivals: Rival_[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly level: LevelConfig,
    runs: readonly GhostRun[],
  ) {
    runs.forEach((run, i) => {
      const path = decodePath(run.path);
      if (!path || path.length < 2) return;
      const color = TINTS[i % TINTS.length] ?? 'mint';
      const start = path[0] ?? [level.spawn.x, level.spawn.y];
      const sprite = scene.add.image(start[0], start[1], 'ghost').setOrigin(0.5, 1).setScale(SCALE).setTint(num(color)).setAlpha(0.5).setDepth(5.5);
      const label = scene.add
        .text(start[0], start[1] - 30, run.mine ? 'you (best)' : run.username, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: css(color),
          stroke: css('ink'),
          strokeThickness: 3,
        })
        .setOrigin(0.5, 1)
        .setDepth(5.6);
      this.rivals.push({ run, path, color, sprite, label, lastX: start[0], state: 'running' });
    });
  }

  get count(): number {
    return this.rivals.length;
  }

  /** Move every rival to where it was at `tick` (fractional ticks are fine). */
  update(tick: number): void {
    for (const r of this.rivals) {
      if (r.state !== 'running') continue;
      const p = pathAt(r.path, tick);
      r.sprite.setPosition(p.x, p.y).setFlipX(p.x < r.lastX - 0.1 ? true : p.x > r.lastX + 0.1 ? false : r.sprite.flipX);
      r.label.setPosition(p.x, p.y - 28);
      r.lastX = p.x;
      if (p.ended) this.end(r, p.x, p.y);
    }
  }

  /** A rival's run is over: finishers fade out at the exit, the rest pop and leave a gravestone. */
  private end(r: Rival_, x: number, y: number): void {
    if (r.run.finished) {
      r.state = 'finished';
      r.label.setText(`${r.run.username} 🏁`);
      this.scene.tweens.add({ targets: [r.sprite, r.label], alpha: 0, duration: 1200, delay: 800 });
      return;
    }
    r.state = 'dead';
    burst(this.scene, x, y - 8);
    r.sprite.setVisible(false);
    this.scene.add.image(x, y, 'stoneOther').setOrigin(0.5, 1).setAlpha(0.55).setTint(num(r.color)).setDepth(4.2);
    r.label.setPosition(x, y - 30).setAlpha(0.8);
  }

  /** Each rival's current height in metres. */
  heights(tick: number): number[] {
    return this.rivals.map((r) => (r.state === 'finished' ? 9999 : heightOf(this.level, pathAt(r.path, tick).y)));
  }

  /** Final results of every rival, for the end screen. */
  results(): Rival[] {
    return this.rivals.map((r) => ({
      username: r.run.username,
      mine: r.run.mine,
      result: { finished: r.run.finished, ticks: r.run.ticks, height: r.run.height },
    }));
  }
}
