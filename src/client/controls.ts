import * as Phaser from 'phaser';
import { FONT_FAMILY, css, num } from '../shared/theme.ts';
import type { PlayerInput } from '../shared/snake/types.ts';

const JOY_RADIUS = 64;
const JOY_DEAD = 10;
const LUNGE_RADIUS = 54;

type Joystick = { id: number; ox: number; oy: number; x: number; y: number };

/**
 * One control scheme with the same power on mouse and touch.
 * Mouse: steer toward the cursor; left click or Space/W/Up boosts; right click or Shift/E lunges; A/D or arrows turn.
 * Touch: a floating joystick wherever the left thumb lands (left 60%), hold the right 40% to boost, LUNGE button above it.
 */
export class Controls {
  private readonly keys = new Set<string>();
  private joy: Joystick | null = null;
  private boostId: number | null = null;
  private lungeId: number | null = null;
  private mouseAim: number | null = null;
  private lungePressed = false;
  private lungeReady = 1;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly lungeLabel: Phaser.GameObjects.Text;
  private touchSeen = false;
  private activity = false;

  constructor(private readonly scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(100);
    this.lungeLabel = scene.add
      .text(0, 0, 'LUNGE', { fontFamily: FONT_FAMILY, fontSize: '15px', color: css('white'), fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(101)
      .setVisible(false);
    scene.input.mouse?.disableContextMenu();
    scene.input.on('pointerdown', this.down, this);
    scene.input.on('pointermove', this.move, this);
    scene.input.on('pointerup', this.up, this);
    scene.input.on('pointerupoutside', this.up, this);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clear);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  private destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clear);
  }

  /** Let go of every key and finger, so nothing stays held across a pause. */
  readonly clear = (): void => {
    this.keys.clear();
    this.joy = null;
    this.boostId = null;
    this.lungeId = null;
  };

  private static readonly HANDLED = new Set([
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'KeyA', 'KeyD', 'KeyW', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyE',
  ]);

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement) return;
    if (!Controls.HANDLED.has(e.code)) return;
    this.activity = true;
    e.preventDefault();
    if (!e.repeat && (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE')) this.lungePressed = true;
    this.keys.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private get w(): number {
    return this.scene.scale.width;
  }

  private get h(): number {
    return this.scene.scale.height;
  }

  /** Centre of the LUNGE button. */
  private lungeCenter(): { x: number; y: number } {
    return { x: this.w - 84, y: this.h - 250 };
  }

  /** Has the player steered or pressed anything since the last reset? Used to fade the round-start banner. */
  get moved(): boolean {
    return this.activity;
  }

  resetActivity(): void {
    this.activity = false;
  }

  private down(p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[] = []): void {
    this.activity = true;
    // A tap on a last-words tag belongs to the tag, not the joystick.
    if (over.length > 0) return;
    if (!p.wasTouch) {
      if (p.rightButtonDown()) this.lungePressed = true;
      return;
    }
    this.touchSeen = true;
    const l = this.lungeCenter();
    if (Math.hypot(p.x - l.x, p.y - l.y) <= LUNGE_RADIUS + 12) {
      this.lungeId = p.id;
      this.lungePressed = true;
    } else if (p.x < this.w * 0.6) {
      if (!this.joy) this.joy = { id: p.id, ox: p.x, oy: p.y, x: p.x, y: p.y };
    } else if (this.boostId === null) {
      this.boostId = p.id;
    }
  }

  private move(p: Phaser.Input.Pointer): void {
    this.activity = true;
    if (p.wasTouch) {
      if (this.joy && this.joy.id === p.id) {
        this.joy.x = p.x;
        this.joy.y = p.y;
      }
      return;
    }
    this.mouseAim = Math.atan2(p.y - this.h / 2, p.x - this.w / 2);
  }

  private up(p: Phaser.Input.Pointer): void {
    if (this.joy && this.joy.id === p.id) this.joy = null;
    if (this.boostId === p.id) this.boostId = null;
    if (this.lungeId === p.id) this.lungeId = null;
  }

  /** 0..1: how ready the lunge is, for the cooldown ring. */
  setLungeReady(fraction: number): void {
    this.lungeReady = fraction;
  }

  get touch(): boolean {
    return this.touchSeen;
  }

  /** The input for this tick. Lunge is edge-triggered so holding the button does not spend mass repeatedly. */
  sample(): PlayerInput {
    const turn = (this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0);
    const pointer = this.scene.input.activePointer;
    const mouseDown = !pointer.wasTouch && pointer.leftButtonDown();
    const boost = this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp') || mouseDown || this.boostId !== null;
    const lunge = this.lungePressed;
    this.lungePressed = false;
    if (turn !== 0) return { turn, boost, lunge };
    if (this.joy) {
      const dx = this.joy.x - this.joy.ox;
      const dy = this.joy.y - this.joy.oy;
      if (Math.hypot(dx, dy) > JOY_DEAD) return { aim: Math.atan2(dy, dx), boost, lunge };
    }
    if (!this.touchSeen && this.mouseAim !== null) return { aim: this.mouseAim, boost, lunge };
    return { boost, lunge };
  }

  /**
   * Draw the joystick and LUNGE button. Call every frame after the camera moved.
   * Screen positions are converted to world points and sizes divided by zoom, so zoom does not distort them.
   */
  draw(visible: boolean, cam: Phaser.Cameras.Scene2D.Camera, head?: { x: number; y: number; r: number }): void {
    const g = this.gfx.clear();
    this.lungeLabel.setVisible(visible && this.touchSeen);
    // A thin ring around the head fills while the lunge recharges (the touch button shows it too).
    if (visible && head && this.lungeReady < 1) {
      g.lineStyle(3, num('cyan'), 0.8);
      g.beginPath();
      g.arc(head.x, head.y, head.r + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.lungeReady, false);
      g.strokePath();
    }
    if (!visible || !this.touchSeen) return;
    const z = 1 / cam.zoom;
    const at = (sx: number, sy: number): Phaser.Math.Vector2 => cam.getWorldPoint(sx, sy);
    const l = at(this.lungeCenter().x, this.lungeCenter().y);
    const lr = LUNGE_RADIUS * z;
    const ready = this.lungeReady >= 1;
    g.fillStyle(num(ready ? 'cyan' : 'deep'), ready ? 0.3 : 0.45).fillCircle(l.x, l.y, lr);
    g.lineStyle(3 * z, num('cyan'), 0.35).strokeCircle(l.x, l.y, lr);
    g.lineStyle(6 * z, num(ready ? 'gold' : 'cyan'), ready ? 0.95 : 0.9);
    g.beginPath();
    g.arc(l.x, l.y, lr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.lungeReady, false);
    g.strokePath();
    this.lungeLabel.setPosition(l.x, l.y).setScale(z);
    if (this.joy) {
      const o = at(this.joy.ox, this.joy.oy);
      const dx = this.joy.x - this.joy.ox;
      const dy = this.joy.y - this.joy.oy;
      const len = Math.min(JOY_RADIUS, Math.hypot(dx, dy));
      const a = Math.atan2(dy, dx);
      g.fillStyle(num('white'), 0.1).fillCircle(o.x, o.y, JOY_RADIUS * z);
      g.lineStyle(2 * z, num('white'), 0.35).strokeCircle(o.x, o.y, JOY_RADIUS * z);
      g.fillStyle(num('white'), 0.35).fillCircle(o.x + Math.cos(a) * len * z, o.y + Math.sin(a) * len * z, 26 * z);
    }
  }
}