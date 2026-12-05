import { css, num, textStyle } from '../../shared/theme.ts';
import * as Phaser from 'phaser';
import { heatBins } from '../../shared/heat.ts';
import { MODIFIER_NAMES } from '../../shared/modifiers.ts';
import { Backdrop } from '../backdrop.ts';
import { session } from '../session.ts';
import { resetRun } from '../session.ts';

const font = (size: number, color = css('white')) => ({ fontFamily: 'monospace', fontSize: `${size}px`, color, align: 'center' });

/** Splash: Day N, level name, today's deaths, yesterday's top grave, return hook, graveyard heatmap, Play. */
export class Splash extends Phaser.Scene {
  private backdrop!: Backdrop;
  constructor() {
    super('Splash');
  }

  create(): void {
    resetRun();
    const { data } = session();
    this.scale.setGameSize(960, 540);
    this.backdrop = new Backdrop(this, 960, 540);
    const t = (y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text =>
      this.add.text(480, y, text, style).setOrigin(0.5);

    this.title();
    t(98, `Day ${data.dayNumber}`, font(30));
    t(130, data.level.name, font(22, css('lilac')));
    let y = 158;
    if (data.modifier) {
      t(y, `CURSED SUNDAY: ${MODIFIER_NAMES[data.modifier]}`, font(18, css('blood')));
      y += 24;
    }
    t(y, `${data.stats.deaths} Redditors died here today`, font(18));
    y += 28;
    const yt = data.yesterdayTopGrave;
    if (yt) {
      t(y, `Yesterday's top grave: “${yt.text}”  — u/${yt.username}`, { ...font(15, css('lavender')), wordWrap: { width: 880 } });
      y += 24;
    }
    const hook = data.me.hook;
    if (hook) {
      const line =
        hook.score >= 0
          ? `Your last words “${hook.text}” got ${hook.score} upvotes`
          : `Your last words “${hook.text}” were called a lie ${-hook.score} times`;
      t(y, line, { ...font(15, css('candle')), wordWrap: { width: 880 } });
      y += 22;
    }
    if (data.me.streak > 1) {
      t(y, `You've died on ${data.me.streak} days in a row`, font(14, css('ember')));
      y += 20;
    }
    this.drawMap(y + 8);

    const play = this.add
      .text(480, 498, '▶  PLAY', { ...font(30, css('ink')), backgroundColor: css('teal'), padding: { x: 28, y: 8 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    const go = (): void => void this.scene.start('Game');
    play.on('pointerup', go);
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Space' || e.code === 'Enter') go();
    };
    window.addEventListener('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', onKey));
  }

  /** Title letters bob and flicker like candlelight. */
  private title(): void {
    const word = 'LAST WORDS';
    const step = 33;
    const x0 = 480 - ((word.length - 1) * step) / 2;
    [...word].forEach((ch, i) => {
      if (ch === ' ') return;
      const l = this.add.text(x0 + i * step, 44, ch, textStyle(52, 'mint')).setOrigin(0.5);
      this.tweens.add({ targets: l, y: 40, duration: 900, delay: i * 110, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: l, alpha: 0.78, duration: 140 + (i % 3) * 60, delay: i * 70, yoyo: true, repeat: -1 });
    });
  }

  override update(_t: number, delta: number): void {
    this.backdrop.update(delta);
  }

  /** Mini-map: the level as purple outlines, deaths as warm candle glows. No box behind it. */
  private drawMap(top: number): void {
    const { level, graves } = session().data;
    const mapH = Math.min(150, 450 - top);
    const mapW = Math.round(mapH * (level.width / level.height));
    const x0 = 480 - mapW / 2;
    const k = mapW / level.width;
    const g = this.add.graphics();
    g.lineStyle(1, num('lilac'), 0.9);
    for (const r of level.platforms) g.strokeRect(x0 + r.x * k, top + r.y * k, Math.max(1, r.w * k), Math.max(1, r.h * k));
    g.lineStyle(1, num('purple'), 0.9);
    for (const r of level.spikes) g.strokeRect(x0 + r.x * k, top + r.y * k, Math.max(1, r.w * k), Math.max(1, r.h * k));
    g.lineStyle(1.5, num('lavender'), 1).strokeRect(
      x0 + level.goal.x * k,
      top + level.goal.y * k,
      Math.max(2, level.goal.w * k),
      Math.max(3, level.goal.h * k),
    );
    const cols = 36;
    const rows = Math.max(1, Math.round(cols * (level.height / level.width)));
    const bins = heatBins(graves.map((v) => [v.x, v.y] as [number, number]), level.width, level.height, cols, rows);
    const cw = mapW / cols;
    const ch = mapH / rows;
    bins.forEach((v, i) => {
      if (v <= 0) return;
      this.add
        .image(x0 + ((i % cols) + 0.5) * cw, top + (Math.floor(i / cols) + 0.5) * ch, 'glow')
        .setTint(v > 0.55 ? num('candle') : num('ember'))
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.18 + v * 0.3)
        .setAlpha(0.3 + v * 0.45);
    });
  }
}