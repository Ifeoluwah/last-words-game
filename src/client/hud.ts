import * as Phaser from 'phaser';
import { FONT_FAMILY, css } from '../shared/theme.ts';
import type { ThemeColor } from '../shared/theme.ts';
import { formatClock } from '../shared/snake/score.ts';
import { powerFlickering } from '../shared/snake/powerups.ts';
import { shieldRapidFlicker } from '../shared/snake/shield.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Snake, World } from '../shared/snake/types.ts';

const style = (size: number, color: ThemeColor = 'white'): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: FONT_FAMILY,
  fontSize: `${size}px`,
  color: css(color),
  stroke: css('ink'),
  strokeThickness: 4,
  fontStyle: 'bold',
});

type Anchored = { text: Phaser.GameObjects.Text; ax: number; ay: number; ox: number; oy: number };

/**
 * Clock, mass, hot-zone / sudden-death banner and a top-5 board.
 * Camera zoom also scales "fixed" objects, so every frame each text is put at the world point under its
 * screen anchor and scaled by 1/zoom. That keeps it the same size and place on screen at any zoom.
 */
export class Hud {
  private readonly items: Anchored[] = [];
  private wrap = 0;
  private readonly clock: Phaser.GameObjects.Text;
  private readonly mass: Phaser.GameObjects.Text;
  private readonly lengthLabel: Phaser.GameObjects.Text;
  private readonly best: Phaser.GameObjects.Text;
  private readonly banner: Phaser.GameObjects.Text;
  private readonly stats: Phaser.GameObjects.Text;
  private readonly mission: Phaser.GameObjects.Text;
  private readonly board: Phaser.GameObjects.Text[] = [];
  /** "SHIELD 12", "MAGNET 4", "APEX 3": compact pills in a row near the score, one per active pickup. */
  private readonly pills: Anchored[] = [];

  constructor(scene: Phaser.Scene) {
    const add = (size: number, ox: number, oy: number, ax: number, ay: number, originX: number, originY: number, color?: ThemeColor): Phaser.GameObjects.Text => {
      const text = scene.add.text(0, 0, '', style(size, color)).setOrigin(originX, originY).setDepth(200).setResolution(2);
      this.items.push({ text, ax, ay, ox, oy });
      return text;
    };
    this.clock = add(30, 0, 4, 0.5, 0, 0.5, 0);
    this.mass = add(34, 0, 40, 0.5, 0, 0.5, 0, 'cyan');
    // The big number is your length; the small label under it says so. Score lives next to the lives flames.
    this.lengthLabel = add(11, 0, 80, 0.5, 0, 0.5, 0, 'lavender');
    this.best = add(16, 0, 96, 0.5, 0, 0.5, 0, 'gold');
    this.banner = add(20, 0, 120, 0.5, 0, 0.5, 0, 'gold');
    this.mission = add(13, 12, 48, 0, 0, 0, 0, 'gold');
    this.stats = add(15, 0, -12, 0.5, 1, 0.5, 1, 'lavender');
    for (const color of ['phase', 'magnet', 'apex'] as const) {
      // Above the lives and score row (game.css .lives sits 42 px up and is about 26 px tall).
      add(14, 0, -76, 0.5, 1, 0.5, 1, color);
      const it = this.items[this.items.length - 1];
      if (it) this.pills.push(it);
    }
    for (let i = 0; i < 5; i++) this.board.push(add(14, -14, 62 + i * 19, 1, 0, 1, 0));
  }

  setVisible(v: boolean): void {
    for (const it of this.items) it.text.setVisible(v);
  }

  /** Place every text on screen. Call after the camera has moved. */
  place(cam: Phaser.Cameras.Scene2D.Camera, width: number, height: number): void {
    // The mission sits in the left column and wraps, so it never runs under the clock on a narrow screen.
    const wrap = Math.round(Math.max(110, width * 0.33));
    if (wrap !== this.wrap) {
      this.wrap = wrap;
      this.mission.setWordWrapWidth(wrap);
    }
    for (const { text, ax, ay, ox, oy } of this.items) {
      const p = cam.getWorldPoint(width * ax + ox, height * ay + oy);
      text.setPosition(p.x, p.y).setScale(1 / cam.zoom);
    }
  }

  /** Today's mission and how far along it is. */
  setMission(text: string, done: boolean): void {
    this.mission.setText(text).setColor(css(done ? 'lime' : 'gold'));
  }

  /** Lay the active pickups' pills out side by side, centred; each blinks as its pickup is about to run out. */
  private updatePills(w: World, me: Snake | undefined): void {
    const alive = me?.alive === true;
    const blink = (fast: boolean): boolean => Math.floor(w.round.t * (fast ? 20 : 14)) % 2 === 0;
    const shieldRapid = alive && shieldRapidFlicker(me);
    const rows = [
      { on: alive && me.shieldLeft > 0, text: `SHIELD ${Math.ceil(me?.shieldLeft ?? 0)}`, hide: alive && me.shieldLeft < TUNING.shield.flickerSeconds && blink(shieldRapid) },
      { on: alive && me.magnetLeft > 0, text: `MAGNET ${Math.ceil(me?.magnetLeft ?? 0)}`, hide: alive && powerFlickering(me.magnetLeft) && blink(true) },
      { on: alive && me.bladeLeft > 0, text: `APEX ${Math.ceil(me?.bladeLeft ?? 0)}`, hide: alive && powerFlickering(me.bladeLeft) && blink(true) },
    ];
    const gap = 14;
    const shown = rows.map((r, i) => ({ r, pill: this.pills[i] })).filter((x) => x.r.on);
    for (const { r, pill } of rows.map((r, i) => ({ r, pill: this.pills[i] }))) pill?.text.setText(r.on ? r.text : '').setVisible(r.on && !r.hide);
    const widths = shown.map((x) => x.pill?.text.width ?? 0);
    let x = -(widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, shown.length - 1)) / 2;
    shown.forEach((s, i) => {
      const wdt = widths[i] ?? 0;
      if (s.pill) s.pill.ox = x + wdt / 2;
      x += wdt + gap;
    });
  }

  update(w: World, me: Snake | undefined): void {
    const left = w.mods.roundSeconds - w.round.t;
    this.clock.setText(formatClock(left)).setColor(css(w.round.suddenDeath ? 'crimson' : 'white'));
    // In sudden death the clock throbs red, faster in the last 10 seconds.
    this.clock.setAlpha(w.round.suddenDeath ? 0.78 + 0.22 * Math.sin(w.round.t * (left < 10 ? 14 : 6)) : 1);
    // Always on screen: while you are a ghost or waiting to respawn it shows the length you died with, dimmed.
    this.mass.setText(me ? String(Math.round(me.mass)) : '').setAlpha(me?.alive ? 1 : 0.5);
    this.lengthLabel.setText(me ? 'LENGTH' : '');
    // Your best length this round. It is never lost when you die.
    this.best.setText(me ? `BEST ${Math.round(me.peak)}` : '');
    this.banner
      .setText(w.round.suddenDeath ? 'SUDDEN DEATH' : w.round.hot ? '2X HOT ZONE' : '')
      .setColor(css(w.round.suddenDeath ? 'crimson' : 'gold'));
    this.stats.setText(me ? `kills ${me.kills}` : '');
    this.updatePills(w, me);
    const top = w.snakes.filter((s) => s.alive).sort((a, b) => b.mass - a.mass).slice(0, 5);
    this.board.forEach((b, i) => {
      const s = top[i];
      b.setText(s ? `${s.kind === 'player' ? 'YOU' : s.name}  ${Math.round(s.mass)}` : '').setColor(css(s?.kind === 'player' ? 'cyan' : 'white'));
    });
  }
}
