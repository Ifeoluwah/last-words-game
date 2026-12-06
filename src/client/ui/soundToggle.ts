import { isMuted, onMuteChange, setMuted } from '../mute.ts';
import { h, overlay } from './dom.ts';
import { icon } from './icons.ts';
import { addTooltip } from './tooltip.ts';

let btn: HTMLButtonElement | null = null;

const glyph = (): SVGSVGElement => icon(isMuted() ? 'mute' : 'volume', 18);
const label = (): string => (isMuted() ? 'Muted' : 'Sound on');

/** The speaker button, always in the top-right corner next to pause. It remembers your choice. */
export const mountSoundToggle = (): void => {
  if (btn) return;
  const b = h('button', 'sound-btn');
  b.append(glyph());
  b.type = 'button';
  b.setAttribute('aria-label', label());
  const refreshTip = addTooltip(b, label);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    setMuted(!isMuted());
  });
  onMuteChange(() => {
    b.replaceChildren(glyph());
    b.setAttribute('aria-label', label());
    refreshTip();
  });
  overlay().append(b);
  btn = b;
};
