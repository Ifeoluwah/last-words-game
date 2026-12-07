import { PRIVATE, normalizeCode } from '../../shared/privateRoom.ts';
import type { PrivateMode, PrivatePlayer } from '../../shared/privateRoom.ts';
import { skinById } from '../../shared/skins.ts';
import { modeLabel } from '../friend.ts';
import { h, hn } from './dom.ts';
import { icon } from './icons.ts';
import { snakeSvg } from './snakeSvg.ts';

/** The code as four glass letter tiles, with a copy button beside them. */
export const codeTiles = (code: string): HTMLElement => {
  const tiles = h('div', 'fr-tiles');
  for (const c of code) tiles.append(h('span', 'fr-tile', c));
  const copy = hn('button', 'fr-copy', icon('copy', 16));
  copy.type = 'button';
  copy.setAttribute('aria-label', 'Copy code');
  copy.addEventListener('click', (e) => {
    e.stopPropagation();
    const done = (): void => {
      copy.replaceChildren(icon('check', 16));
      copy.classList.add('done');
      window.setTimeout(() => {
        copy.replaceChildren(icon('copy', 16));
        copy.classList.remove('done');
      }, 1400);
    };
    void navigator.clipboard?.writeText(code).then(done, done);
  });
  return hn('div', 'fr-code', tiles, copy);
};

/**
 * Four glass boxes for a code. Letters become capitals, anything else is dropped, focus moves on by itself, Backspace
 * goes back, and a whole code pasted (or typed fast) into any box fills them all. Calls `onCode` once all four are set.
 */
export const codeInput = (onCode: (code: string) => void): { el: HTMLElement; clear: () => void; focus: () => void } => {
  const row = h('div', 'fr-boxes');
  const boxes: HTMLInputElement[] = [];
  const fill = (from: number, text: string): void => {
    const letters = normalizeCode(text).split('');
    let i = from;
    for (const c of letters) {
      const b = boxes[i];
      if (!b) break;
      b.value = c;
      i++;
    }
    boxes[Math.min(i, PRIVATE.codeLength - 1)]?.focus();
    const code = boxes.map((b) => b.value).join('');
    if (code.length === PRIVATE.codeLength) onCode(code);
  };
  for (let i = 0; i < PRIVATE.codeLength; i++) {
    const b = h('input', 'fr-box');
    b.type = 'text';
    b.maxLength = PRIVATE.codeLength;
    b.autocomplete = 'off';
    b.spellcheck = false;
    b.inputMode = 'text';
    b.setAttribute('autocapitalize', 'characters');
    b.setAttribute('aria-label', `Code letter ${i + 1}`);
    b.addEventListener('input', () => {
      const v = b.value;
      b.value = '';
      fill(i, v);
    });
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !b.value && i > 0) {
        const prev = boxes[i - 1];
        if (prev) {
          prev.value = '';
          prev.focus();
        }
      }
    });
    b.addEventListener('paste', (e) => {
      e.preventDefault();
      fill(i, e.clipboardData?.getData('text') ?? '');
    });
    boxes.push(b);
    row.append(b);
  }
  return {
    el: row,
    clear: () => {
      for (const b of boxes) b.value = '';
      boxes[0]?.focus();
    },
    focus: () => boxes[0]?.focus(),
  };
};

/** One player in the lobby: their snake in its skin, and their name. */
export const playerRow = (p: PrivatePlayer | null, tag: string, away = false): HTMLElement => {
  if (!p) return hn('div', 'fr-player empty', h('span', 'fr-snake'), h('span', 'fr-name', 'Waiting for friend…'), h('span', 'fr-tag', tag));
  const preview = h('span', 'fr-snake');
  preview.append(snakeSvg(skinById(p.sk)));
  return hn('div', away ? 'fr-player away' : 'fr-player', preview, h('span', 'fr-name', `u/${p.n}`), h('span', 'fr-tag', tag));
};

/** Co-op | Rivalry: the host switches it, the friend sees what the host picked. */
export const modeSwitch = (mode: PrivateMode, host: boolean, onPick: (m: PrivateMode) => void): HTMLElement => {
  const seg = h('div', host ? 'mode-seg fr-mode' : 'mode-seg fr-mode readonly');
  for (const m of ['coop', 'rivalry'] as const) {
    const b = h('button', m === mode ? 'mode-opt on' : 'mode-opt', modeLabel(m));
    b.type = 'button';
    b.disabled = !host;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (host && m !== mode) onPick(m);
    });
    seg.append(b);
  }
  return seg;
};

/** What the two modes mean, in one line. */
export const modeLine = (mode: PrivateMode): string =>
  mode === 'coop' ? 'Pass through each other. Your scores add up.' : 'Normal collisions. Highest score wins.';
