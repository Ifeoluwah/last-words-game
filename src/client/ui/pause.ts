import { button, h, overlay } from './dom.ts';
import { icon } from './icons.ts';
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
  overlay().classList.remove('is-paused');
};

/** Puts a pause panel up. Anything underneath, such as the respawn card, is hidden until it is cleared. */
const put = (el: HTMLElement): void => {
  clearPausePanel();
  panel = el;
  overlay().classList.add('is-paused');
  overlay().append(el);
};

/** PAUSED: Resume, a sound toggle and Home (which asks first). */
export const showPausePanel = (onResume: () => void, onLeave: () => void): void => {
  const el = h('div', 'pause');
  const card = h('div', 'card');
  el.append(card);
  const menu = (): void => {
    card.replaceChildren(h('div', 'pause-title', 'PAUSED'), button('Resume', 'play-btn', onResume));
    const label = (): string => (isMuted() ? 'Sound: OFF' : 'Sound: ON');
    const mute = button(label(), 'ghost-btn', () => {
      setMuted(!isMuted());
      mute.textContent = label();
    });
    const home = button('', 'ghost-btn', confirmLeave);
    home.replaceChildren(icon('home', 16), ' Home');
    card.append(mute, home);
  };
  const confirmLeave = (): void => {
    const row = h('div', 'confirm-row');
    row.append(button('Leave', 'ghost-btn danger', onLeave), button('Stay', 'ghost-btn', menu));
    card.replaceChildren(h('div', 'pause-title small', 'Leave this round?'), h('div', 'note', 'Your best score is saved.'), row);
  };
  menu();
  put(el);
};
/** The 3-2-1 before play restarts. */
export const showCountdown = (n: number): void => {
  const el = h('div', 'pause');
  el.append(h('div', 'count', String(n)));
  put(el);
};
