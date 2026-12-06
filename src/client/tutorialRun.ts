import * as Phaser from 'phaser';
import { FONT_FAMILY, ROLE, css } from '../shared/theme.ts';
import type { CueKind } from '../shared/snake/cues.ts';
import { ARROW_AFTER, STEP_CUES, TUTORIAL_STEPS, TUTORIAL_TEXT, beginStep, guidePoint, retireDummy, stepDone } from '../shared/snake/tutorial.ts';
import type { StepState } from '../shared/snake/tutorial.ts';
import type { GameEvent, World } from '../shared/snake/types.ts';
import { getSnake } from '../shared/snake/world.ts';
import { sound } from './sound.ts';
import { GuideView } from './guideView.ts';
import { hintSpot } from './hintSpot.ts';
import { isTouchDevice } from './hint.ts';
import { TutorialUI } from './ui/tutorialUI.ts';

/** How long READY? stays up, and how long each of 3, 2, 1 does. */
const READY_SECONDS = 1.0;
const COUNT_SECONDS = 0.8;

type Phase = 'steps' | 'ready' | 'count';

/**
 * The guided intro. It owns the tutorial world's lessons: it sets each one up, watches for it to be done, moves on at
 * once, and ends with READY? and 3-2-1. Skip is always on screen. Labels and rings are drawn in the arena, beside the
 * snake and never on it.
 */
export class TutorialRun {
  private index: number;
  private st: StepState;
  private phase: Phase = 'steps';
  private phaseT = 0;
  private finished = false;
  private arrowShown = false;
  private readonly pending: GameEvent[] = [];
  private readonly title: Phaser.GameObjects.Text;
  private readonly line: Phaser.GameObjects.Text;
  private readonly ui: TutorialUI;
  constructor(
    scene: Phaser.Scene,
    private readonly world: World,
    private readonly guide: GuideView,
    private readonly onEnd: (skipped: boolean) => void,
    startAt = 0,
  ) {
    this.index = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, startAt));
    this.st = beginStep(world, TUTORIAL_STEPS[this.index] ?? 'steer');
    console.info(`[tutorial] step ${this.st.step}`);
    const style = { fontFamily: FONT_FAMILY, color: css('white'), stroke: css('ink'), align: 'center' };
    this.title = scene.add.text(0, 0, '', { ...style, fontSize: '21px', strokeThickness: 5, fontStyle: 'bold' }).setOrigin(0.5).setDepth(160).setResolution(2);
    this.line = scene.add.text(0, 0, '', { ...style, fontSize: '15px', strokeThickness: 4 }).setOrigin(0.5).setDepth(160).setResolution(2);
    this.ui = new TutorialUI(() => this.end(true));
  }
  /** Every game event, as it happens. */
  feed(e: GameEvent): void {
    if (e.kind === 'death' && e.snakeId === this.st.dummyId) retireDummy(this.world, e.snakeId);
    this.pending.push(e);
  }
  private end(skipped: boolean): void {
    if (this.finished) return;
    this.finished = true;
    this.onEnd(skipped);
  }
  private next(): void {
    const old = getSnake(this.world, this.st.dummyId);
    if (old) {
      old.alive = false;
      old.retired = true;
    }
    this.world.orbs.length = 0;
    this.index++;
    const step = TUTORIAL_STEPS[this.index];
    if (step) {
      this.st = beginStep(this.world, step);
      this.arrowShown = false;
      console.info(`[tutorial] step ${step}`);
    } else {
      this.phase = 'ready';
      this.phaseT = 0;
      this.ui.showCount('READY?');
      console.info('[tutorial] ready');
    }
  }
  /** Once per frame, after the sim has run. */
  tick(dt: number): void {
    if (this.finished) return;
    if (this.phase === 'steps') {
      if (stepDone(this.world, this.st, this.pending.splice(0), dt)) this.next();
      return;
    }
    this.pending.length = 0;
    this.phaseT += dt;
    if (this.phase === 'ready' && this.phaseT >= READY_SECONDS) {
      this.phase = 'count';
      this.phaseT = 0;
    }
    if (this.phase === 'count') {
      const n = 3 - Math.floor(this.phaseT / COUNT_SECONDS);
      if (n <= 0) {
        this.end(false);
        return;
      }
      const text = String(n);
      if (this.ui.current() !== text) {
        this.ui.showCount(text);
        sound.tick();
      }
    }
  }
  /** The action cues this lesson shows (the same ones, with the same rules, as a live round). None between lessons. */
  cueKinds(): readonly CueKind[] {
    return this.phase === 'steps' && !this.finished ? (STEP_CUES[TUTORIAL_STEPS[this.index] ?? 'steer'] ?? []) : [];
  }

  /** Labels and the stuck arrow. Call after the camera has moved. */
  draw(time: number, zoom: number, view: Phaser.Geom.Rectangle): void {
    const me = getSnake(this.world, this.world.playerId);
    if (this.finished || this.phase !== 'steps' || !me?.alive) {
      this.title.setVisible(false);
      this.line.setVisible(false);
      return;
    }
    const step = TUTORIAL_STEPS[this.index] ?? 'steer';
    const text = TUTORIAL_TEXT[step];
    const target = guidePoint(this.world, this.st);
    // Not at all: with the arrow up, keep the label clear of it as well.
    const stuck = this.st.t >= ARROW_AFTER && target !== null;
    const arrowTip = stuck && target ? { x: me.x + ((target.x - me.x) / Math.hypot(target.x - me.x, target.y - me.y)) * (me.r + 90), y: me.y + ((target.y - me.y) / Math.hypot(target.x - me.x, target.y - me.y)) * (me.r + 90) } : null;
    const spot = hintSpot(me, view, zoom, [...this.world.orbs, ...(target ? [target] : []), ...(arrowTip ? [arrowTip] : [])]);
    const k = 1 / zoom;
    // Above the head the line sits under the title; below the head the title sits over the line.
    this.title.setText(text.title).setPosition(spot.x, spot.y).setScale(k).setVisible(true);
    this.line.setText(isTouchDevice() ? text.touch : text.desktop).setPosition(spot.x, spot.y + 24 * k).setScale(k).setVisible(true);
    // Stuck for a few seconds: a pulsing arrow shows the way. (The action ring is the live round's cue, drawn by the arena.)
    if (stuck && !this.arrowShown) {
      this.arrowShown = true;
      console.info('[tutorial] arrow');
    }
    if (stuck && target) this.guide.arrow(me.x, me.y, target.x, target.y, me.r + 62, time, zoom, ROLE.weak);
  }
  destroy(): void {
    this.finished = true;
    this.title.destroy();
    this.line.destroy();
    this.ui.destroy();
  }
}
