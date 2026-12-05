import * as Phaser from 'phaser';
import { heatBins } from '../../shared/heat.ts';
import { MODIFIER_NAMES } from '../../shared/modifiers.ts';
import { session } from '../session.ts';
import { resetRun } from '../session.ts';

const font = (size: number, color = '#f3ecff') => ({ fontFamily: 'monospace', fontSize: `${size}px`, color, align: 'center' });

/** Splash: Day N, level name, today's deaths, yesterday's top grave, return hook, graveyard heatmap, Play. */
export class Splash extends Phaser.Scene {
  constructor() {
    super('Splash');
  }

  create(): void {
    resetRun();
    const { data } = session();
    this.add.image(0, 0, 'bg').setOrigin(0);
    const t = (y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text =>
      this.add.text(480, y, text, style).setOrigin(0.5);

    t(44, 'LAST WORDS', font(52, '#8ff5e6'));
    t(98, `Day ${data.dayNumber}`, font(30));
    t(130, data.level.name, font(22, '#9b6bd6'));
    let y = 158;
    if (data.modifier) {
      t(y, `CURSED SUNDAY: ${MODIFIER_NAMES[data.modifier]}`, font(18, '#ff7a9c'));
      y += 24;
    }
    t(y, `${data.stats.deaths} Redditors died here today`, font(18));
    y += 28;
    const yt = data.yesterdayTopGrave;
    if (yt) {
      t(y, `Yesterday's top grave: “${yt.text}”  — u/${yt.username}`, { ...font(15, '#cbb8f0'), wordWrap: { width: 880 } });
      y += 24;
    }
    const hook = data.me.hook;
    if (hook) {
      const line =
        hook.score >= 0
          ? `Your last words “${hook.text}” got ${hook.score} upvotes`
          : `Your last words “${hook.text}” were called a lie ${-hook.score} times`;
      t(y, line, { ...font(15, '#fff2a8'), wordWrap: { width: 880 } });
      y += 22;
    }
    if (data.me.streak > 1) {
      t(y, `You've died on ${data.me.streak} days in a row`, font(14, '#ff9a3c'));
      y += 20;
    }
    this.drawMap(y + 8);

    const play = this.add
      .text(480, 498, '▶  PLAY', { ...font(30, '#120a1f'), backgroundColor: '#2fd6c0', padding: { x: 28, y: 8 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    const go = (): void => void this.scene.start('Game');
    play.on('pointerup', go);
    this.input.keyboard?.once('keydown-SPACE', go);
    this.input.keyboard?.once('keydown-ENTER', go);
  }

  /** Mini-map of the level with a glowing cell per cluster of graves. */
  private drawMap(top: number): void {
    const { level, graves } = session().data;
    const mapH = Math.min(150, 450 - top);
    const mapW = Math.round(mapH * (level.width / level.height));
    const x0 = 480 - mapW / 2;
    const k = mapW / level.width;
    const g = this.add.graphics();
    g.fillStyle(0x120a1f, 0.9).fillRect(x0 - 3, top - 3, mapW + 6, mapH + 6);
    g.fillStyle(0x4b2e5e, 1);
    for (const r of level.platforms) g.fillRect(x0 + r.x * k, top + r.y * k, Math.max(1, r.w * k), Math.max(1, r.h * k));
    g.fillStyle(0x2fd6c0, 1).fillRect(x0 + level.goal.x * k, top + level.goal.y * k, Math.max(2, level.goal.w * k), Math.max(2, level.goal.h * k));
    const cols = 48;
    const rows = Math.round(cols * (level.height / level.width));
    const bins = heatBins(graves.map((v) => [v.x, v.y] as [number, number]), level.width, level.height, cols, rows);
    const cw = mapW / cols;
    const ch = mapH / rows;
    bins.forEach((v, i) => {
      if (v <= 0) return;
      const hue = (170 - v * 170) / 360;
      const color = Phaser.Display.Color.HSLToColor(hue, 0.9, 0.45 + v * 0.15).color;
      g.fillStyle(color, 0.3 + v * 0.7).fillRect(x0 + (i % cols) * cw, top + Math.floor(i / cols) * ch, cw + 0.5, ch + 0.5);
    });
  }
}
