import { wallWarning } from '../shared/snake/wallWarn.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { h, overlay } from './ui/dom.ts';

/** How far outside the screen the glow's centre sits, as a share of the screen: the glow hugs the edge facing the wall. */
const REACH = 0.62;

/**
 * A soft crimson glow on the edge of the screen that faces the wall, pulsing, and stronger the closer your head gets.
 * The wall is round, so "that edge" is the way from the middle of the arena out to you: near a corner it glows there.
 */
export class WallGlow {
  private readonly el: HTMLElement;
  private last = '';

  constructor() {
    this.el = h('div', 'wall-glow');
    overlay().append(this.el);
  }

  update(w: World, me: Snake | undefined, active: boolean, time: number): void {
    const warn = active ? wallWarning(w, me) : null;
    if (!warn) {
      this.set('0', '50%', '50%');
      return;
    }
    const pulse = 0.7 + 0.3 * Math.sin(time * 6);
    const strength = 0.3 + 0.7 * warn.strength;
    this.set((Math.round(strength * pulse * 50) / 50).toFixed(2), `${Math.round(50 + warn.ux * 100 * REACH)}%`, `${Math.round(50 + warn.uy * 100 * REACH)}%`);
  }

  private set(opacity: string, x: string, y: string): void {
    const key = `${opacity}|${x}|${y}`;
    if (key === this.last) return;
    this.last = key;
    this.el.style.opacity = opacity;
    this.el.style.setProperty('--gx', x);
    this.el.style.setProperty('--gy', y);
  }
}
