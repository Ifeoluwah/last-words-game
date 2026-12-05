import * as Phaser from 'phaser';
import { FONT_FAMILY, css } from '../shared/theme.ts';
import { START_MASS } from '../shared/snake/constants.ts';
import type { Snake } from '../shared/snake/types.ts';

const STORAGE_KEY = 'ss.boosted';
const MAX_SHOWN_SECONDS = 7;

const isTouchDevice = (): boolean => window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

const alreadyBoosted = (): boolean => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

const rememberBoost = (): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // Private mode: the hint may show again next visit. Fine.
  }
};

/**
 * The only tutorial text in the game: "HOLD TO BOOST" floats by your snake for a few seconds once you are big
 * enough to boost, and is gone for good the first time you do.
 */
export class BoostHint {
  private readonly text: Phaser.GameObjects.Text;
  private boosted = alreadyBoosted();
  private shown = 0;

  constructor(scene: Phaser.Scene) {
    this.text = scene.add
      .text(0, 0, '', { fontFamily: FONT_FAMILY, fontSize: '15px', color: css('white'), stroke: css('ink'), strokeThickness: 4, fontStyle: 'bold' })
      .setOrigin(0.5, 0)
      .setDepth(150)
      .setResolution(2)
      .setVisible(false);
  }

  /** A new life starts the few seconds again, until the player has boosted once. */
  reset(): void {
    this.shown = 0;
  }

  update(me: Snake | undefined, zoom: number, dt: number, playing: boolean): void {
    if (this.boosted) {
      this.text.setVisible(false);
      return;
    }
    if (me?.boosting) {
      this.boosted = true;
      rememberBoost();
      this.text.setVisible(false);
      return;
    }
    // Boosting needs more than the starting mass, so wait until the first orb is eaten.
    if (!playing || !me || !me.alive || me.mass < START_MASS + 1 || this.shown >= MAX_SHOWN_SECONDS) {
      this.text.setVisible(false);
      return;
    }
    this.shown += dt;
    this.text
      .setText(isTouchDevice() ? 'HOLD RIGHT SIDE TO BOOST' : 'HOLD CLICK TO BOOST')
      .setPosition(me.x, me.y + me.r + 16 / zoom)
      .setScale(1 / zoom)
      .setAlpha(0.65 + 0.35 * Math.sin(this.shown * 6))
      .setVisible(true);
  }
}
