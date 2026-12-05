import { TUNING } from '../../shared/snake/tuning.ts';
import { h, overlay } from './dom.ts';

/** Your souls: small flames low on the screen, next to the score line. A spent soul goes dark. */
export class SoulsView {
  private readonly el: HTMLElement;
  private readonly flames: HTMLElement[] = [];
  private lastKey = '';

  constructor() {
    this.el = h('div', 'souls');
    const row = h('span', 'flames');
    for (let i = 0; i < TUNING.souls.perRound; i++) {
      const f = h('i');
      this.flames.push(f);
      row.append(f);
    }
    this.el.append(row);
    this.el.style.display = 'none';
    overlay().append(this.el);
  }

  /** `atRisk`: your ghost is out reclaiming, so the soul on the line flickers. */
  update(souls: number, visible: boolean, atRisk: boolean): void {
    const key = `${souls}${visible ? 'v' : 'h'}${atRisk ? 'r' : ''}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.el.style.display = visible ? '' : 'none';
    this.flames.forEach((f, i) => {
      f.classList.toggle('lost', i >= souls);
      f.classList.toggle('risk', atRisk && i === souls - 1);
    });
  }

  /** "SOUL SAVED!": the flames pulse once. */
  saved(): void {
    this.el.classList.remove('saved');
    // Reading offsetWidth restarts the CSS animation.
    void this.el.offsetWidth;
    this.el.classList.add('saved');
  }
}
