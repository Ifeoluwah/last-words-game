import * as Phaser from 'phaser';
import { FONT_FAMILY, css } from '../shared/theme.ts';
import { START_MASS } from '../shared/snake/constants.ts';
import type { Snake } from '../shared/snake/types.ts';

const MAX_SHOWN_SECONDS = 7;

export const isTouchDevice = (): boolean => window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

export const remembered = (key: string): boolean => {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

export const remember = (key: string): void => {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Private mode: the hint may show again next visit. Fine.
  }
};

type HintSpec = {
  storageKey: string;
  text: () => string;
  /** Is the player in a position to use the move right now? */
  ready: (me: Snake, sinceSpawn: number) => boolean;
  /** Did the player just do it? Then the hint is gone for good. */
  used: (me: Snake) => boolean;
  /** How far below the snake the text floats, in screen pixels. */
  offset: number;
};

/** A short hint that floats by your snake for a few seconds and is gone for good the first time you use the move. */
class FirstUseHint {
  private readonly text: Phaser.GameObjects.Text;
  private done: boolean;
  private shown = 0;
  private alive = 0;

  constructor(scene: Phaser.Scene, private readonly spec: HintSpec) {
    this.done = remembered(spec.storageKey);
    this.text = scene.add
      .text(0, 0, '', { fontFamily: FONT_FAMILY, fontSize: '15px', color: css('white'), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
      .setOrigin(0.5, 0)
      .setDepth(150)
      .setResolution(2)
      .setVisible(false);
  }

  /** A new life starts the few seconds again, until the player has used the move once. */
  reset(): void {
    this.shown = 0;
    this.alive = 0;
  }

  update(me: Snake | undefined, zoom: number, dt: number, playing: boolean): void {
    if (this.done) {
      this.text.setVisible(false);
      return;
    }
    if (me && this.spec.used(me)) {
      this.done = true;
      remember(this.spec.storageKey);
      this.text.setVisible(false);
      return;
    }
    if (playing && me?.alive) this.alive += dt;
    if (!playing || !me || !me.alive || !this.spec.ready(me, this.alive) || this.shown >= MAX_SHOWN_SECONDS) {
      this.text.setVisible(false);
      return;
    }
    this.shown += dt;
    this.text
      .setText(this.spec.text())
      .setPosition(me.x, me.y + me.r + this.spec.offset / zoom)
      .setScale(1 / zoom)
      .setAlpha(0.65 + 0.35 * Math.sin(this.shown * 6))
      .setVisible(true);
  }
}

/** "HOLD TO BOOST" once you are big enough to boost (boosting is not allowed at the starting mass). */
export class BoostHint extends FirstUseHint {
  constructor(scene: Phaser.Scene) {
    super(scene, {
      storageKey: 'ss.boosted',
      text: () => (isTouchDevice() ? 'HOLD RIGHT SIDE TO BOOST' : 'HOLD CLICK TO BOOST'),
      ready: (me) => me.mass >= START_MASS + 1,
      used: (me) => me.boosting,
      offset: 16,
    });
  }
}

/** "SHIFT TO LUNGE" / "TAP TO LUNGE": shown once you can afford a lunge and have been playing a little while. */
export class LungeHint extends FirstUseHint {
  constructor(scene: Phaser.Scene) {
    super(scene, {
      storageKey: 'ss.lunged',
      text: () => (isTouchDevice() ? 'TAP TO LUNGE' : 'SHIFT TO LUNGE'),
      ready: (me, sinceSpawn) => me.mass >= START_MASS + 8 && me.lungeCd === 0 && sinceSpawn > 12,
      used: (me) => me.lungeT > 0,
      offset: 40,
    });
  }
}
