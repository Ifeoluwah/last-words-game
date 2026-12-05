import { css } from '../shared/theme.ts';
import * as Phaser from 'phaser';
import type { LevelConfig, Rect } from '../shared/types.ts';

const tiledSpikes = (scene: Phaser.Scene, r: Rect): void => {
  scene.add
    .tileSprite(r.x, r.y, r.w, r.h, 'spikes')
    .setOrigin(0)
    .setTileScale(1, r.h / 16)
    .setDepth(3);
};

export type GateView = {
  /** Show the soul counter; opens (removes bars) once `open` is true. */
  update: (deaths: number, open: boolean) => void;
};

/**
 * Draws spikes, fake spikes (identical art, harmless), fake doors (near-identical to the goal), and the gate.
 * Which of them kill is decided by the sim, not by anything drawn here.
 */
export const buildHazards = (scene: Phaser.Scene, level: LevelConfig): GateView | null => {
  for (const r of level.spikes) tiledSpikes(scene, r);
  for (const r of level.fakeSpikes) tiledSpikes(scene, r);
  for (const r of level.fakeDoors) {
    scene.add.image(r.x, r.y, 'doorFake').setOrigin(0).setDisplaySize(r.w, r.h).setDepth(1);
  }
  const gate = level.gate;
  if (!gate) return null;
  const bars = scene.add.tileSprite(gate.x, gate.y, gate.w, gate.h, 'gate').setOrigin(0).setDepth(3);
  const sign = scene.add
    .text(gate.x + gate.w / 2, gate.y - 6, '', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: css('mint'),
      stroke: css('ink'),
      strokeThickness: 3,
      align: 'center',
    })
    .setOrigin(0.5, 1)
    .setDepth(5);
  return {
    update: (deaths, open) => {
      sign.setText(open ? 'the way is open' : `${deaths} / ${gate.opensAtDeaths}\nsouls sacrificed`);
      if (open && bars.visible) {
        scene.tweens.add({ targets: bars, alpha: 0, duration: 600, onComplete: () => bars.setVisible(false) });
      }
    },
  };
};
