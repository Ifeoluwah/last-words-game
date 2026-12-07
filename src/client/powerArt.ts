import type * as Phaser from 'phaser';
import { PALETTE as PAL, rgba } from '../shared/theme.ts';
import { makeTexture } from './artUtil.ts';

/** Texture size of the two pickups below. They are drawn at this size and shown at TUNING.*.pickupScale orbs. */
export const POWER_TEX = 64;

/**
 * The Magnet and Apex Blade pickups, drawn in code (no image files). Their shapes never repeat another pickup's: the
 * shield is the only hexagon, the magnet the only horseshoe, the blade the only star. The live parts (the magnet's
 * pulsing arcs, the blade's spin) are drawn in powerView.ts.
 */
export const makePowerTextures = (scene: Phaser.Scene): void => {
  // A sleek U-shaped horseshoe, opening up, tilted 30 degrees: violet arms, glowing white pole tips.
  makeTexture(scene, 'magnet', POWER_TEX, POWER_TEX, (ctx) => {
    ctx.translate(32, 34);
    ctx.rotate(Math.PI / 6);
    ctx.lineCap = 'butt';
    const arc = (): void => {
      ctx.beginPath();
      ctx.moveTo(-13, -14);
      ctx.lineTo(-13, 2);
      ctx.arc(0, 2, 13, Math.PI, 0, true);
      ctx.lineTo(13, -14);
    };
    // Soft outer glow, then the dark rim, then the violet body with a lighter centre line.
    ctx.shadowColor = rgba('magnet', 0.9);
    ctx.shadowBlur = 8;
    arc();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    arc();
    ctx.strokeStyle = PAL.magnet;
    ctx.lineWidth = 9;
    ctx.stroke();
    arc();
    ctx.strokeStyle = rgba('crisp', 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();
    // The pole tips: glowing white caps.
    ctx.shadowColor = rgba('crisp', 1);
    ctx.shadowBlur = 7;
    ctx.fillStyle = PAL.crisp;
    for (const x of [-13, 13]) ctx.fillRect(x - 4.5, -20, 9, 7);
    ctx.shadowBlur = 0;
  });

  // A four-point star: crimson blades with a dark rim, a gold core. Spun live.
  makeTexture(scene, 'apex', POWER_TEX, POWER_TEX, (ctx) => {
    ctx.translate(32, 32);
    const star = (outer: number, inner: number): void => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
    };
    ctx.shadowColor = rgba('apex', 0.95);
    ctx.shadowBlur = 9;
    star(27, 8);
    ctx.fillStyle = PAL.apex;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    // A bright edge down one side of each blade, so it reads as sharp metal.
    star(22, 5);
    ctx.strokeStyle = rgba('crisp', 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.shadowColor = rgba('apexCore', 1);
    ctx.shadowBlur = 8;
    ctx.fillStyle = PAL.apexCore;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });
};
