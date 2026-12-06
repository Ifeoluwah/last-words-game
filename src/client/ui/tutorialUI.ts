import { h, overlay } from './dom.ts';
/** The two bits of DOM the tutorial needs: a small Skip button that is always there, and the READY? and 3-2-1 text. */
export class TutorialUI {
  private readonly skip: HTMLButtonElement;
  private readonly count: HTMLElement;
  constructor(onSkip: () => void) {
    this.skip = h('button', 'tut-skip', 'SKIP');
    this.skip.type = 'button';
    this.skip.addEventListener('click', (e) => {
      e.stopPropagation();
      onSkip();
    });
    this.count = h('div', 'tut-count');
    this.count.style.display = 'none';
    overlay().append(this.skip, this.count);
  }
  /** Big centre text (READY?, 3, 2, 1), or null to hide it. */
  showCount(text: string | null): void {
    this.count.style.display = text === null ? 'none' : 'block';
    if (text !== null) this.count.textContent = text;
  }
  /** The text on show, so the countdown only changes it (and ticks) when the number changes. */
  current(): string {
    return this.count.style.display === 'none' ? '' : (this.count.textContent ?? '');
  }
  destroy(): void {
    this.skip.remove();
    this.count.remove();
  }
}
