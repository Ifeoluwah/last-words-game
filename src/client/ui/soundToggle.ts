import { isMuted, onMuteChange, setMuted } from '../mute.ts';
import { h, overlay } from './dom.ts';

let btn: HTMLButtonElement | null = null;

const icon = (): string => (isMuted() ? '\u{1F507}' : '\u{1F50A}');

/** The speaker button, always in the top-right corner next to pause. It remembers your choice. */
export const mountSoundToggle = (): void => {
  if (btn) return;
  const b = h('button', 'sound-btn', icon());
  b.type = 'button';
  b.setAttribute('aria-label', 'Sound on or off');
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    setMuted(!isMuted());
  });
  onMuteChange(() => {
    b.textContent = icon();
  });
  overlay().append(b);
  btn = b;
};
