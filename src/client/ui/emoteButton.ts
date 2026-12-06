import { EMOTES } from '../../shared/live.ts';
import { h, hn, overlay } from './dom.ts';
import { icon } from './icons.ts';

let root: HTMLElement | null = null;
let menu: HTMLElement | null = null;
let main: HTMLButtonElement | null = null;
let buttons: HTMLButtonElement[] = [];

const isTouch = (): boolean => window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

/**
 * A small corner button for phones: tap it, then tap one of the four reactions. On desktop the keys 1 to 4 do the same,
 * so the button only appears on touch screens.
 */
export const mountEmoteButton = (onPick: (index: number) => void): void => {
  if (root) return;
  root = h('div', 'emote-box');
  root.style.display = 'none';
  menu = h('div', 'emote-menu');
  menu.style.display = 'none';
  buttons = EMOTES.map((label, i) => {
    const b = h('button', 'emote-pick', label);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (menu) menu.style.display = 'none';
      onPick(i);
    });
    menu?.append(b);
    return b;
  });
  main = hn('button', 'emote-btn', icon('chat', 20));
  main.type = 'button';
  main.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menu) menu.style.display = menu.style.display === 'none' ? 'flex' : 'none';
  });
  root.append(menu, main);
  overlay().append(root);
};

/** Show the corner button while you are in a round (touch devices only). */
export const setEmoteButtonVisible = (visible: boolean): void => {
  if (!root) return;
  root.style.display = visible && isTouch() ? 'flex' : 'none';
  if (!visible && menu) menu.style.display = 'none';
};

/** Grey the button out while the 2 second cooldown runs. */
export const setEmoteCooldown = (cooling: boolean): void => {
  if (main) main.classList.toggle('cooling', cooling);
  for (const b of buttons) b.disabled = cooling;
};
