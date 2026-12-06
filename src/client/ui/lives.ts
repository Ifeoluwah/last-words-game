import { TUNING } from '../../shared/snake/tuning.ts';
import { h, overlay } from './dom.ts';

/** Your lives: small flames low on the screen, with your current score beside them. A spent life goes dark. */
export class LivesView {
  private readonly el: HTMLElement;
  private readonly flames: HTMLElement[] = [];
  private readonly score: HTMLElement;
  private lastKey = '';

  constructor() {
    this.el = h('div', 'lives');
    const row = h('span', 'flames');
    for (let i = 0; i < TUNING.lives.perRound; i++) {
      const f = h('i');
      this.flames.push(f);
      row.append(f);
    }
    this.score = h('span', 'lives-score');
    this.el.append(row, this.score);
    this.el.style.display = 'none';
    overlay().append(this.el);
  }

  /** `atRisk`: your ghost is out reclaiming, so the life on the line flickers. */
  update(lives: number, visible: boolean, atRisk: boolean, score: number): void {
    const key = `${lives}${visible ? 'v' : 'h'}${atRisk ? 'r' : ''}|${score}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.el.style.display = visible ? '' : 'none';
    this.score.textContent = `SCORE ${score}`;
    this.flames.forEach((f, i) => {
      f.classList.toggle('lost', i >= lives);
      f.classList.toggle('risk', atRisk && i === lives - 1);
    });
  }

  /** "LIFE SAVED!": the flames pulse once. */
  saved(): void {
    this.el.classList.remove('saved');
    // Reading offsetWidth restarts the CSS animation.
    void this.el.offsetWidth;
    this.el.classList.add('saved');
  }
}
