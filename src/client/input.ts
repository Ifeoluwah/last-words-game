import type { SimInput } from '../shared/sim/types.ts';

type Held = { left: boolean; right: boolean; jump: boolean; dash: boolean };

/** Keyboard and touch both write here; the game reads the merged result each tick. */
export const keyboard: Held = { left: false, right: false, jump: false, dash: false };
export const touch: Held = { left: false, right: false, jump: false, dash: false };

export const readInput = (): SimInput => ({
  left: keyboard.left || touch.left,
  right: keyboard.right || touch.right,
  jump: keyboard.jump || touch.jump,
  dash: keyboard.dash || touch.dash,
});

export const clearInput = (): void => {
  for (const h of [keyboard, touch]) {
    h.left = false;
    h.right = false;
    h.jump = false;
    h.dash = false;
  }
};

const isTyping = (t: EventTarget | null): boolean =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;

const apply = (e: KeyboardEvent, down: boolean): boolean => {
  switch (e.code) {
    case 'ArrowLeft':
    case 'KeyA':
      keyboard.left = down;
      return true;
    case 'ArrowRight':
    case 'KeyD':
      keyboard.right = down;
      return true;
    case 'ArrowUp':
    case 'KeyW':
    case 'Space':
      keyboard.jump = down;
      return true;
    case 'ShiftLeft':
    case 'ShiftRight':
    case 'KeyX':
      keyboard.dash = down;
      return true;
    default:
      return false;
  }
};

export const installKeyboard = (): void => {
  window.addEventListener('keydown', (e) => {
    if (isTyping(e.target)) return;
    if (apply(e, true)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (apply(e, false) && !isTyping(e.target)) e.preventDefault();
  });
  window.addEventListener('blur', clearInput);
};
