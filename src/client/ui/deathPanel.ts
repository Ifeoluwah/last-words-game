import type { Cause } from '../../shared/types.ts';
import { MAX_TEXT } from '../../shared/types.ts';
import { button, h, overlay } from './dom.ts';

export type DeathPanelOptions = {
  cause: Cause;
  chips: readonly string[];
  /** Autofocus the text box. Desktop only; focusing on mobile pops the keyboard over the game. */
  autofocus: boolean;
  onLeave: (text: string) => void;
  onSkip: () => void;
};

const TITLES: Record<Cause, string> = {
  spike: 'Skewered.',
  door: 'That door lied.',
  fall: 'Gravity wins.',
  crush: 'Flattened.',
  fog: 'The fog got you.',
  other: 'You died.',
};

const KEY_GUARD_MS = 350;

/** The post-death panel. Skip is always one tap or key; it never traps the player. */
export const openDeathPanel = (o: DeathPanelOptions): (() => void) => {
  const panel = h('div', 'panel');
  const openedAt = performance.now();
  let done = false;

  const input = h('input');
  input.type = 'text';
  input.maxLength = MAX_TEXT;
  input.placeholder = 'Your last words…';
  input.autocomplete = 'off';
  input.setAttribute('enterkeyhint', 'send');
  const leave = button('Leave Last Words', 'btn primary', () => {
    // Never greyed out: with an empty box it just focuses the field.
    if (input.value.trim() === '') input.focus();
    else finish(() => o.onLeave(input.value));
  });
  const skip = button('Skip / Respawn', 'btn ghost', () => finish(o.onSkip));

  const chips = h('div', 'chips');
  for (const c of o.chips) chips.append(button(c, 'chip', () => finish(() => o.onLeave(c))));

  const close = (): void => {
    window.removeEventListener('keydown', onKey, true);
    panel.remove();
  };
  function finish(action: () => void): void {
    if (done) return;
    done = true;
    close();
    action();
  }
  function onKey(e: KeyboardEvent): void {
    if (e.repeat || performance.now() - openedAt < KEY_GUARD_MS) {
      if (e.code === 'Space' && input.value.trim() === '') e.preventDefault();
      return;
    }
    const empty = input.value.trim() === '';
    if (e.code === 'Escape' || (e.code === 'Space' && empty) || (e.code === 'Enter' && empty)) {
      e.preventDefault();
      finish(o.onSkip);
    } else if (e.code === 'Enter') {
      e.preventDefault();
      finish(() => o.onLeave(input.value));
    }
  }

  panel.append(
    h('h2', '', TITLES[o.cause]),
    h('p', '', 'Warn the next player. Or lie to them.'),
    chips,
    input,
    (() => {
      const row = h('div', 'row');
      row.append(leave, skip);
      return row;
    })(),
  );
  overlay().append(panel);
  window.addEventListener('keydown', onKey, true);
  if (o.autofocus) input.focus({ preventScroll: true });
  return () => {
    done = true;
    close();
  };
};
