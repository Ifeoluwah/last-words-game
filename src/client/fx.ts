import { num } from '../shared/theme.ts';
import * as Phaser from 'phaser';

const COLORS = [num('purple'), num('lilac'), num('teal'), num('mint')];

/** Pixel burst: ~12 purple/teal specks. */
export const burst = (scene: Phaser.Scene, x: number, y: number): void => {
  for (let i = 0; i < 12; i++) {
    const p = scene.add.image(x, y, 'spark').setTint(COLORS[i % COLORS.length] ?? 0xffffff).setDepth(9).setScale(1.5);
    const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
    const d = Phaser.Math.Between(14, 34);
    scene.tweens.add({
      targets: p,
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d - 6,
      alpha: 0,
      duration: Phaser.Math.Between(260, 460),
      ease: 'Quad.easeOut',
      onComplete: () => p.destroy(),
    });
  }
};

export const shake = (scene: Phaser.Scene): void => {
  scene.cameras.main.shake(120, 0.006);
};

let audio: AudioContext | null = null;

/** A tiny low thud, synthesised. Silent if audio is unavailable. */
export const thud = (): void => {
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.14);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  } catch {
    // Audio is optional.
  }
};

/** A tiny ghost rises from where the player died and fades. Total under a second. */
export const ghostRise = (scene: Phaser.Scene, x: number, y: number): void => {
  const g = scene.add.image(x, y, 'ghost').setOrigin(0.5, 1).setAlpha(0.85).setDepth(9);
  scene.tweens.add({ targets: g, y: y - 38, alpha: 0, duration: 800, ease: 'Sine.easeOut', onComplete: () => g.destroy() });
};
