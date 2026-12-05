import { button, h, overlay } from './dom.ts';
import { isMuted, setMuted } from '../mute.ts';

let panel: HTMLElement | null = null;
let pauseBtn: HTMLButtonElement | null = null;

/** The small pause button in the top-right corner. It is a real DOM button, so it never reaches the game's touch zones. */
export const mountPauseButton = (onClick: () => void): void => {
  if (pauseBtn) return;
  const b = button('', 'pause-btn', onClick);
  b.append(h('span', 'bar'), h('span', 'bar'));
  b.setAttribute('aria-label', 'Pause');
  b.style.display = 'none';
  overlay().append(b);
  pauseBtn = b;
};

export const setPauseButtonVisible = (visible: boolean): void => {
  if (pauseBtn) pauseBtn.style.display = visible ? '' : 'none';
};

export const clearPausePanel = (): void => {
  panel?.remove();
  panel = null;
};

const put = (el: HTMLElement): void => {
  clearPausePanel();
  panel = el;
  overlay().append(el);
};

/** PAUSED: Resume, a sound toggle and Quit round. */
export const showPausePanel = (onResume: () => void, onQuit: () => void): void => {
  const el = h('div', 'pause');
  const card = h('div', 'card');
  card.append(h('div', 'pause-title', 'PAUSED'));
  card.append(button('Resume', 'play-btn', onResume));
  const label = (): string => (isMuted() ? 'Sound: OFF' : 'Sound: ON');
  const mute = button(label(), 'ghost-btn', () => {
    setMuted(!isMuted());
    mute.textContent = label();
  });
  card.append(mute);
  card.append(button('Quit round', 'ghost-btn', onQuit));
  el.append(card);
  put(el);
};

/** The 3-2-1 before play restarts. */
export const showCountdown = (n: number): void => {
  const el = h('div', 'pause');
  el.append(h('div', 'count', String(n)));
  put(el);
};
