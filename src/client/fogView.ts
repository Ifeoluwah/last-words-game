import * as Phaser from 'phaser';
import { fogSpeed, fogTop } from '../shared/sim/fog.ts';
import { num } from '../shared/theme.ts';
import type { LevelConfig } from '../shared/types.ts';
import { VIEW_H, VIEW_W } from './view.ts';

const EDGE_H = 128;
/** The wavy edge sits this far from the bottom of the edge sprite, matching the texture. */
const EDGE_OFFSET = 76;

/**
 * The Reaper's fog. A solid body plus a wavy glowing edge in the world, and a faint copy fixed to the
 * bottom of the screen that fades in as the fog falls behind, so the pressure is always visible.
 */
export class FogView {
  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly edge: Phaser.GameObjects.TileSprite;
  private readonly hint: Phaser.GameObjects.TileSprite;
  private top = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly level: LevelConfig,
  ) {
    const depth = 8;
    this.body = scene.add.rectangle(0, 0, level.width, level.height + 1200, num('night'), 0.97).setOrigin(0, 0).setDepth(depth);
    this.edge = scene.add.tileSprite(0, 0, level.width, EDGE_H, 'fogWall').setOrigin(0, 1).setDepth(depth);
    this.hint = scene.add
      .tileSprite(0, VIEW_H + 40, VIEW_W, EDGE_H, 'fogWall')
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(30)
      .setAlpha(0);
  }

  /** World y of the fog edge now. */
  get edgeY(): number {
    return this.top;
  }

  update(tick: number, camY: number, delta: number): void {
    const fog = this.level.fog;
    if (!fog) return;
    this.top = fogTop(fog, tick);
    this.body.setPosition(0, this.top + EDGE_OFFSET - 40);
    this.edge.setPosition(0, this.top + EDGE_OFFSET - 40 + 1).tilePositionX += delta * 0.03;
    // Off-screen fog shows as a faint band at the bottom edge of the screen.
    const camBottom = camY + VIEW_H;
    const behind = this.top - camBottom;
    this.hint.tilePositionX += delta * 0.03;
    this.hint.setAlpha(behind > 0 ? Math.max(0.2, 0.7 - behind / 1400) : 0);
  }

  /** Current speed in px/s, for the HUD. */
  speed(tick: number): number {
    return this.level.fog ? fogSpeed(this.level.fog, tick) : 0;
  }
}
