import { MAX_TEXT } from '../../shared/types.ts';
import type { Grave } from '../../shared/types.ts';
import { QUICK_CHIPS } from '../../shared/presets.ts';
import { h } from './dom.ts';

/** Sends the message; resolves with the saved tag, or the reason it was refused. */
export type SendLastWords = (text: string) => Promise<{ tag: Grave } | { reason: string }>;

/**
 * Optional last words for the death card: five quick chips and a small text box. A chip sends at once. Nothing here is
 * required: tapping Respawn skips it, so skipping is still one tap.
 */
export const lastWordsBox = (send: SendLastWords): HTMLElement => {
  const box = h('div', 'lastwords');
  const note = h('div', 'lw-note', 'Leave last words here (optional)');
  const row = h('div', 'lw-chips');
  const input = h('input', 'lw-input');
  input.type = 'text';
  input.maxLength = MAX_TEXT;
  input.placeholder = 'or write your own';
  input.autocomplete = 'off';
  const submit = h('button', 'lw-send', 'Leave it');
  submit.type = 'button';
  let sent = false;

  const go = (text: string): void => {
    if (sent || text.trim().length === 0) return;
    sent = true;
    for (const b of Array.from(box.querySelectorAll('button'))) b.disabled = true;
    input.disabled = true;
    note.textContent = 'Saving...';
    void send(text).then((r) => {
      if ('tag' in r) {
        note.textContent = 'Left it. It will show where you died.';
        note.classList.add('ok');
      } else {
        note.textContent = r.reason;
        sent = false;
        for (const b of Array.from(box.querySelectorAll('button'))) b.disabled = false;
        input.disabled = false;
      }
    });
  };

  for (const text of QUICK_CHIPS) {
    const chip = h('button', 'lw-chip', text);
    chip.type = 'button';
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      go(text);
    });
    row.append(chip);
  }
  submit.addEventListener('click', (e) => {
    e.stopPropagation();
    go(input.value);
  });
  input.addEventListener('keydown', (e) => {
    // Typing must never respawn, steer or pause.
    e.stopPropagation();
    if (e.key === 'Enter') go(input.value);
  });
  const typing = h('div', 'lw-typing');
  typing.append(input, submit);
  box.append(note, row, typing);
  return box;
};
