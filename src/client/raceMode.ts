import * as Phaser from 'phaser';
import type { GhostRun } from '../shared/api.ts';
import { standing } from '../shared/race.ts';
import type { Standing } from '../shared/race.ts';
import type { RunResult } from '../shared/run.ts';
import { FONT_FAMILY, css } from '../shared/theme.ts';
import type { LevelConfig } from '../shared/types.ts';
import { RaceGhosts } from './raceGhosts.ts';
import { VIEW_H, VIEW_W } from './view.ts';

const COUNTDOWN_S = 3;
const GO_SHOWN_S = 0.6;

/** Race the Crowd: a short countdown, rivals replaying together with you, and a live place. */
export class RaceMode {
  readonly ghosts: RaceGhosts;
  private left = COUNTDOWN_S + GO_SHOWN_S;
  private readonly text: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, level: LevelConfig, runs: readonly GhostRun[]) {
    this.ghosts = new RaceGhosts(scene, level, runs);
    this.text = scene.add
      .text(VIEW_W / 2, VIEW_H * 0.36, '3', { fontFamily: FONT_FAMILY, fontSize: '120px', color: css('candle'), stroke: css('ink'), strokeThickness: 10 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(40);
    const note = this.ghosts.count === 0 ? 'No ghosts yet today.\nPlay Solo to leave one!' : `${this.ghosts.count} ghost${this.ghosts.count === 1 ? '' : 's'} racing you`;
    this.note = scene.add
      .text(VIEW_W / 2, VIEW_H * 0.36 + 100, note, { fontFamily: FONT_FAMILY, fontSize: '20px', color: css('lavender'), align: 'center', stroke: css('ink'), strokeThickness: 5 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(40);
  }

  /** Advance the countdown. Returns true on the frame the race starts. */
  tickCountdown(deltaMs: number): boolean {
    if (this.left <= 0) return false;
    this.left -= deltaMs / 1000;
    const n = Math.ceil(this.left - GO_SHOWN_S);
    this.text.setText(n > 0 ? String(n) : 'GO!');
    if (this.left > 0) return false;
    this.text.destroy();
    this.note.destroy();
    return true;
  }

  /** Move the rivals and return the player's current place (1 = ahead of every ghost). */
  update(tick: number, playerHeight: number): number {
    this.ghosts.update(tick);
    return 1 + this.ghosts.heights(tick).filter((h) => h > playerHeight).length;
  }

  get total(): number {
    return this.ghosts.count + 1;
  }

  /** Final standing against every rival's full recorded run. */
  finish(me: RunResult): { me: RunResult; standing: Standing } {
    return { me, standing: standing(me, this.ghosts.results()) };
  }
}
