import * as Phaser from 'phaser';
import { heatBins } from '../../shared/heat.ts';
import { MODIFIER_NAMES } from '../../shared/modifiers.ts';
import { css, num, textStyle } from '../../shared/theme.ts';
import { Backdrop } from '../backdrop.ts';
import { startMode } from '../modeStart.ts';
import { resetRun, session } from '../session.ts';
import { VIEW_H, VIEW_W } from '../view.ts';

const CX = VIEW_W / 2;

/** Splash: Day N, level name, today's deaths, yesterday's top grave, return hook, graveyard heatmap, Play. */
export class Splash extends Phaser.Scene {
  private backdrop!: Backdrop;

  constructor() {
    super('Splash');
  }

  create(): void {
    resetRun();
    const { data } = session();
    this.scale.setGameSize(VIEW_W, VIEW_H);
    this.backdrop = new Backdrop(this, VIEW_W, VIEW_H);
    const wrap = { wordWrap: { width: VIEW_W - 50 } };
    const t = (y: number, text: string, size: number, color: Parameters<typeof css>[0] = 'white'): void => {
      this.add.text(CX, y, text, { ...textStyle(size, color), ...wrap }).setOrigin(0.5);
    };

    this.title(100);
    t(176, `Day ${data.dayNumber}`, 34);
    t(216, data.level.name, 22, 'lilac');
    let y = 252;
    if (data.modifier) {
      t(y, `CURSED SUNDAY: ${MODIFIER_NAMES[data.modifier]}`, 17, 'blood');
      y += 28;
    }
    t(y, `${data.stats.deaths} Redditors died here today`, 18);
    y += 34;
    const yt = data.yesterdayTopGrave;
    if (yt) {
      t(y, `Yesterday's top grave: “${yt.text}” by u/${yt.username}`, 15, 'lavender');
      y += 42;
    }
    const hook = data.me.hook;
    if (hook) {
      t(
        y,
        hook.score >= 0
          ? `Your last words “${hook.text}” got ${hook.score} upvotes`
          : `Your last words “${hook.text}” were called a lie ${-hook.score} times`,
        15,
        'candle',
      );
      y += 42;
    }
    if (data.me.streak > 1) {
      t(y, `You've died on ${data.me.streak} days in a row`, 14, 'ember');
      y += 28;
    }
    this.drawMap(y + 10, 740);

    let starting = false;
    const begin = (mode: 'solo' | 'race'): void => {
      if (starting) return;
      starting = true;
      void startMode(this, mode);
    };
    const solo = this.add
      .text(CX, 790, '▶  SOLO CLIMB', { ...textStyle(30, 'ink'), backgroundColor: css('candle'), padding: { x: 30, y: 11 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: solo, scale: 1.04, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    solo.on('pointerup', () => begin('solo'));
    t(826, "today's official climb · counts for the leaderboard", 12, 'lavender');
    const race = this.add
      .text(CX, 874, '👻  RACE THE CROWD', { ...textStyle(24, 'white'), backgroundColor: css('purple'), padding: { x: 26, y: 10 } })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    race.on('pointerup', () => begin('race'));
    t(908, "race today's best ghosts · doesn't count", 12, 'lavender');
    t(938, 'move ← →   jump Space (twice!)   dash Shift   slide on walls', 12, 'lavender');

    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Space' || e.code === 'Enter') begin('solo');
      else if (e.code === 'KeyR') begin('race');
    };
    window.addEventListener('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', onKey));
  }
  /** Title letters bob and flicker like candlelight. */
  private title(y: number): void {
    const word = 'LAST WORDS';
    const step = 40;
    const x0 = CX - ((word.length - 1) * step) / 2;
    [...word].forEach((ch, i) => {
      if (ch === ' ') return;
      const l = this.add.text(x0 + i * step, y, ch, textStyle(56, 'mint')).setOrigin(0.5);
      this.tweens.add({ targets: l, y: y - 4, duration: 900, delay: i * 110, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: l, alpha: 0.78, duration: 140 + (i % 3) * 60, delay: i * 70, yoyo: true, repeat: -1 });
    });
  }

  override update(_t: number, delta: number): void {
    this.backdrop.update(delta);
  }

  /** Mini-map: the tower as purple outlines, deaths as warm candle glows. No box behind it. */
  private drawMap(top: number, bottom: number): void {
    const { level, graves } = session().data;
    const mapH = Math.max(120, bottom - top);
    const k = mapH / level.height;
    const mapW = level.width * k;
    const x0 = CX - mapW / 2;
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
    const cols = 12;
    const rows = Math.max(1, Math.round(cols * (level.height / level.width)));
    const bins = heatBins(
      graves.filter((v) => !v.official).map((v): [number, number] => [v.x, v.y]),
      level.width,
      level.height,
      cols,
      rows,
    );
    const cw = mapW / cols;
    const ch = mapH / rows;
    bins.forEach((v, i) => {
      if (v <= 0) return;
      this.add
        .image(x0 + ((i % cols) + 0.5) * cw, top + (Math.floor(i / cols) + 0.5) * ch, 'glow')
        .setTint(v > 0.55 ? num('candle') : num('ember'))
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.2 + v * 0.35)
        .setAlpha(0.35 + v * 0.45);
    });
  }
}
