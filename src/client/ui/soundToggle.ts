import { isMuted, onMuteChange, setMuted } from '../mute.ts';
import { h, overlay } from './dom.ts';
import { icon } from './icons.ts';

let btn: HTMLButtonElement | null = null;

const glyph = (): SVGSVGElement => icon(isMuted() ? 'mute' : 'volume', 18);

/** The speaker button, always in the top-right corner next to pause. It remembers your choice. */
export const mountSoundToggle = (): void => {
  if (btn) return;
  const b = h('button', 'sound-btn');
  b.append(glyph());
  b.type = 'button';
  b.setAttribute('aria-label', 'Sound on or off');
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    setMuted(!isMuted());
  });
  onMuteChange(() => {
    b.replaceChildren(glyph());
  });
  overlay().append(b);
  btn = b;
};
