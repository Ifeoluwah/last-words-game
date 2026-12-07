import { modifierById } from '../../shared/daily.ts';
import type { DailyModId } from '../../shared/daily.ts';
import { ApiFailure, api } from '../api.ts';
import { h, hn, overlay } from './dom.ts';
import { icon } from './icons.ts';

const seenKey = (day: string): string => `vr.rulePick.${day}`;

/**
 * Yesterday's #1 opens the game: "You were yesterday's champion! Choose tomorrow's arena rule", three rules, one tap.
 * Shown once a day on this device (closing it counts); the server decides who may choose and keeps the first pick.
 */
export const maybePickRule = (day: string, options: readonly DailyModId[] | null): void => {
  if (!options || options.length === 0 || document.querySelector('.skin-modal')) return;
  try {
    if (localStorage.getItem(seenKey(day))) return;
    localStorage.setItem(seenKey(day), '1');
  } catch {
    // Private mode: show it anyway.
  }
  const back = h('div', 'skin-modal friend-modal rule-modal');
  const box = h('div', 'tcard friend-box rule-box');
  const note = h('div', 'fr-note');
  const close = (): void => back.remove();
  const choices = h('div', 'rule-options');
  for (const id of options) {
    const m = modifierById(id);
    if (!m) continue;
    const b = hn('button', 'rule-option', h('span', 'rule-name', m.name), h('span', 'rule-effect', m.effect));
    b.type = 'button';
    b.addEventListener('click', () => {
      for (const x of choices.querySelectorAll('button')) x.disabled = true;
      b.classList.add('on');
      void api.chooseRule(id).then(
        () => {
          choices.replaceWith(hn('div', 'rule-done', h('div', 'rule-name', m.name), h('div', 'fr-label', 'Tomorrow’s rule. Everyone will see you chose it.')));
          window.setTimeout(close, 2200);
        },
        (e: unknown) => {
          note.textContent = e instanceof ApiFailure ? e.message : 'Network hiccup. Try again.';
          for (const x of choices.querySelectorAll('button')) x.disabled = false;
          b.classList.remove('on');
        },
      );
    });
    choices.append(b);
  }
  const x = hn('button', 'help-close', icon('close', 18));
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  x.addEventListener('click', close);
  const head = hn('div', 'help-head', hn('div', 'rule-crown', icon('crown', 18), h('span', 'panel-title', 'CHAMPION')), x);
  box.append(head, h('div', 'fr-title', "You were yesterday's champion!"), h('div', 'fr-label', "Choose tomorrow's arena rule"), choices, note);
  box.addEventListener('click', (e) => e.stopPropagation());
  back.addEventListener('click', close);
  back.append(box);
  overlay().append(back);
};
