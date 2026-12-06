import type { Grave } from '../../shared/types.ts';
import { h, hn, overlay } from './dom.ts';
import { icon } from './icons.ts';

let open: HTMLElement | null = null;
let timer: number | undefined;

export const closeTagPopup = (): void => {
  open?.remove();
  open = null;
  window.clearTimeout(timer);
};

/** Result of a vote: the tag's new score and your vote (1, -1 or 0), or null if it was refused. */
export type VoteFn = (value: 1 | -1) => Promise<{ score: number; myVote: number } | null>;

/**
 * A small popup next to a tapped tag: who left it, its score, and thumbs up / down (the existing vote rules).
 * It closes itself after a few seconds. Your own tag has no buttons.
 */
export const showTagPopup = (tag: Grave, x: number, y: number, mine: boolean, myVote: number, vote: VoteFn): void => {
  closeTagPopup();
  const el = h('div', 'tag-popup');
  el.append(h('div', 'tag-text', tag.text));
  const meta = h('div', 'tag-meta', `u/${tag.username}  \u00b7  ${tag.score}`);
  el.append(meta);
  if (!mine) {
    const row = h('div', 'tag-votes');
    const up = hn('button', myVote === 1 ? 'tag-vote on' : 'tag-vote', icon('thumbUp', 18));
    const down = hn('button', myVote === -1 ? 'tag-vote on' : 'tag-vote', icon('thumbDown', 18));
    for (const [b, value] of [[up, 1], [down, -1]] as const) {
      b.type = 'button';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        void vote(value).then((r) => {
          if (!r) return;
          meta.textContent = `u/${tag.username}  \u00b7  ${r.score}`;
          up.classList.toggle('on', r.myVote === 1);
          down.classList.toggle('on', r.myVote === -1);
        });
      });
    }
    row.append(up, down);
    el.append(row);
  }
  el.style.left = `${Math.max(8, Math.min(window.innerWidth - 190, x - 90))}px`;
  el.style.top = `${Math.max(8, y - 90)}px`;
  overlay().append(el);
  open = el;
  timer = window.setTimeout(closeTagPopup, 5000);
};
