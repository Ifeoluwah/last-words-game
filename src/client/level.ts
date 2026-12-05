import * as Phaser from 'phaser';
import { platformAt } from '../shared/sim/geometry.ts';
import type { LevelConfig, Rect } from '../shared/types.ts';

/** Draws the level's solid parts and goal from data. Moving platforms are positioned from the sim tick. */
export class LevelView {
  private readonly movers: { img: Phaser.GameObjects.TileSprite; index: number }[] = [];

  constructor(scene: Phaser.Scene, private readonly level: LevelConfig) {
    scene.add.image(0, 0, 'bg').setOrigin(0).setDepth(0);
    for (const r of level.platforms) {
      scene.add.tileSprite(r.x, r.y, r.w, r.h, 'rock').setOrigin(0).setDepth(2);
    }
    level.movingPlatforms.forEach((mp, index) => {
      const img = scene.add.tileSprite(mp.x, mp.y, mp.w, mp.h, 'mover').setOrigin(0).setDepth(2);
      this.movers.push({ img, index });
    });
    const g = level.goal;
    scene.add.image(g.x, g.y, 'door').setOrigin(0).setDisplaySize(g.w, g.h).setDepth(1);
  }

  /** Move platforms to where the sim says they are at this tick. */
  update(tick: number): void {
    for (const m of this.movers) {
      const mp = this.level.movingPlatforms[m.index];
      if (!mp) continue;
      const r: Rect = platformAt(mp, tick);
      m.img.setPosition(r.x, r.y);
    }
  }
}
