import { TUNING } from '../shared/snake/tuning.ts';
import { clearPausePanel, showCountdown, showPausePanel } from './ui/pause.ts';

type PauseHooks = {
  /** Only rounds you are in can be paused, not the splash or the results. */
  canPause: () => boolean;
  onPaused: () => void;
  /** Play restarts now (after the 3-2-1). */
  onResumed: () => void;
  /** Home was confirmed: the round is over and the title screen comes back. */
  onLeave: () => void;
};

/**
 * Freezes the round. While `frozen` is true the scene must not step the sim or advance any timers,
 * so bots, ghost, orbs and the round clock all stop together.
 * It pauses by itself when the tab is hidden, the window loses focus, or the game scrolls out of view.
 */
export class PauseGate {
  private state: 'off' | 'paused' | 'counting' = 'off';
  private left = 0;
  private shown = 0;
  private observer: IntersectionObserver | null = null;

  constructor(private readonly hooks: PauseHooks) {
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('blur', this.pause);
    document.addEventListener('visibilitychange', this.onVisibility);
    const stage = document.getElementById('stage');
    if (stage && typeof IntersectionObserver !== 'undefined') {
      // Works inside the Reddit iframe: the viewport it measures against is the top-level page.
      this.observer = new IntersectionObserver((entries) => {
        const e = entries[entries.length - 1];
        if (e && e.intersectionRatio < 0.5) this.pause();
      }, { threshold: [0, 0.5, 1] });
      this.observer.observe(stage);
    }
  }

  get frozen(): boolean {
    return this.state !== 'off';
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('blur', this.pause);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.observer?.disconnect();
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.repeat || (e.code !== 'Escape' && e.code !== 'KeyP')) return;
    if (this.state === 'off') this.pause();
    else if (this.state === 'paused') this.resume();
  };

  private readonly onVisibility = (): void => {
    if (document.hidden) this.pause();
  };

  readonly pause = (): void => {
    if (this.state === 'paused' || (this.state === 'off' && !this.hooks.canPause())) return;
    const first = this.state === 'off';
    this.state = 'paused';
    if (first) this.hooks.onPaused();
    showPausePanel(this.resume, this.leave);
  };

  readonly resume = (): void => {
    if (this.state !== 'paused') return;
    this.state = 'counting';
    this.left = TUNING.pause.countdownSeconds;
    this.shown = 0;
    this.tick(0);
  };

  private readonly leave = (): void => {
    this.state = 'off';
    clearPausePanel();
    this.hooks.onLeave();
  };

  /** Call every frame with real elapsed seconds. Runs the 3-2-1. */
  tick(dt: number): void {
    if (this.state !== 'counting') return;
    this.left -= dt;
    if (this.left <= 0) {
      this.state = 'off';
      clearPausePanel();
      this.hooks.onResumed();
      return;
    }
    const n = Math.ceil(this.left);
    if (n !== this.shown) {
      this.shown = n;
      showCountdown(n);
    }
  }
}
