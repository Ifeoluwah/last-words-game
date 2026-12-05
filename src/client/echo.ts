import * as Phaser from 'phaser';
import { MAX_ECHO_POINTS } from '../shared/types.ts';
import type { EchoPoint, Grave } from '../shared/types.ts';

/** Ring buffer of the player's last positions (one per tick, ~0.25 s). */
export class EchoRecorder {
  private readonly buf: EchoPoint[] = [];

  push(x: number, y: number): void {
    this.buf.push([Math.round(x), Math.round(y)]);
    if (this.buf.length > MAX_ECHO_POINTS) this.buf.shift();
  }

  snapshot(): EchoPoint[] {
    return [...this.buf];
  }

  clear(): void {
    this.buf.length = 0;
  }
}

const SLOW = 5; // play 5x slower than real time so it is readable

/** Faint silhouettes replaying how top graves died. One ghost per playback. */
export class EchoPlayer {
  private timer?: Phaser.Time.TimerEvent;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly top: () => Grave[],
  ) {}

  /** Every few seconds, replay one of the top 5 graves that carries an echo. */
  start(): void {
    let i = 0;
    this.timer = this.scene.time.addEvent({
      delay: 3500,
      loop: true,
      callback: () => {
        const list = this.top()
          .filter((g) => g.echo && g.echo.length > 1)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
        const g = list[i++ % Math.max(1, list.length)];
        if (g) this.play(g);
      },
    });
  }

  stop(): void {
    this.timer?.remove();
  }

  play(g: Grave): void {
    const path = g.echo;
    if (!path || path.length < 2) return;
    const ghost = this.scene.add.image(path[0]?.[0] ?? g.x, path[0]?.[1] ?? g.y, 'ghost').setOrigin(0.5, 1).setAlpha(0.35).setDepth(5.5);
    const state = { t: 0 };
    this.scene.tweens.add({
      targets: state,
      t: path.length - 1,
      duration: (path.length / 60) * 1000 * SLOW,
      ease: 'Linear',
      onUpdate: () => {
        const i = Math.min(path.length - 1, Math.floor(state.t));
        const p = path[i];
        if (p) ghost.setPosition(p[0], p[1]);
      },
      onComplete: () => {
        this.scene.tweens.add({ targets: ghost, alpha: 0, scale: 1.8, duration: 220, onComplete: () => ghost.destroy() });
      },
    });
  }
}
