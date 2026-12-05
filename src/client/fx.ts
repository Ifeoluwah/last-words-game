import * as Phaser from 'phaser';
import { num } from '../shared/theme.ts';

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

export const shake = (scene: Phaser.Scene, ms = 120, intensity = 0.006): void => {
  scene.cameras.main.shake(ms, intensity);
};

/** A tiny ghost rises from where the player died and fades. Total under a second. */
export const ghostRise = (scene: Phaser.Scene, x: number, y: number): void => {
  const g = scene.add.image(x, y, 'ghost').setOrigin(0.5, 1).setAlpha(0.85).setDepth(9);
  scene.tweens.add({ targets: g, y: y - 38, alpha: 0, duration: 800, ease: 'Sine.easeOut', onComplete: () => g.destroy() });
};

/** A ring of specks for the double jump. */
export const airRing = (scene: Phaser.Scene, x: number, y: number): void => {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = scene.add.image(x, y, 'spark').setTint(num('mint')).setDepth(5).setAlpha(0.9);
    scene.tweens.add({
      targets: p,
      x: x + Math.cos(a) * 16,
      y: y + Math.sin(a) * 6,
      alpha: 0,
      duration: 260,
      onComplete: () => p.destroy(),
    });
  }
};

/** Dust kicked up at the feet. `dir` pushes it sideways. */
export const dust = (scene: Phaser.Scene, x: number, y: number, dir = 0): void => {
  for (let i = 0; i < 4; i++) {
    const p = scene.add.image(x, y, 'spark').setTint(num('lavender')).setDepth(5).setAlpha(0.7);
    scene.tweens.add({
      targets: p,
      x: x + dir * Phaser.Math.Between(4, 14) + Phaser.Math.Between(-4, 4),
      y: y - Phaser.Math.Between(2, 9),
      alpha: 0,
      duration: 240,
      onComplete: () => p.destroy(),
    });
  }
};

/** Short synthesised sound effects. Silent if audio is unavailable. */
let audio: AudioContext | null = null;

const tone = (from: number, to: number, seconds: number, type: OscillatorType, gain: number): void => {
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(audio.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.01);
  } catch {
    // Audio is optional.
  }
};

export const sfx = {
  jump: (): void => tone(300, 560, 0.1, 'square', 0.05),
  double: (): void => tone(480, 900, 0.12, 'square', 0.05),
  wallJump: (): void => tone(380, 700, 0.1, 'triangle', 0.08),
  dash: (): void => tone(900, 140, 0.14, 'sawtooth', 0.04),
  thud: (): void => tone(140, 40, 0.16, 'triangle', 0.18),
};

/** Kept for existing callers. */
export const thud = sfx.thud;
