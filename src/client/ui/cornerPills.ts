import type { Board } from '../../shared/api.ts';
import type { GameMode } from '../../shared/mode.ts';
import { formatTotal } from '../../shared/team.ts';
import { h, hn } from './dom.ts';
import { teamMark } from './icons.ts';
import { soloView, teamWarView } from './modeCard.ts';
import type { ModeCardInfo } from './modeCard.ts';

/** How many names the leaderboard dropdown lists. */
const TOP_SHOWN = 5;

const NOTHING_YET = 'Be the first today';

let closer = false;
/** One page-wide listener: a click anywhere outside a pill closes the open one. */
const closeOnOutsideClick = (): void => {
  if (closer) return;
  closer = true;
  document.addEventListener('click', (e) => {
    for (const open of Array.from(document.querySelectorAll('.corner-pill.open'))) {
      if (!(e.target instanceof Node) || !open.contains(e.target)) open.classList.remove('open');
    }
  });
};

export type CornerPill = { el: HTMLElement; set: (summary: (string | Node)[], body: HTMLElement[]) => void };

/** A slim translucent pill in a top corner. Click or tap opens a small dropdown; on desktop hovering does too. */
const cornerPill = (side: 'left' | 'right'): CornerPill => {
  closeOnOutsideClick();
  const el = h('div', `corner-pill ${side}`);
  const main = h('button', 'corner-main');
  main.type = 'button';
  const drop = h('div', 'corner-drop');
  el.append(main, drop);
  main.addEventListener('click', (e) => {
    e.stopPropagation();
    for (const other of Array.from(document.querySelectorAll('.corner-pill.open'))) if (other !== el) other.classList.remove('open');
    el.classList.toggle('open');
  });
  return {
    el,
    set: (summary, body) => {
      main.replaceChildren(...summary);
      drop.replaceChildren(...body);
    },
  };
};

const row = (rank: string, name: string, score: string, mine = false): HTMLElement =>
  hn(
    'div',
    mine ? 'drop-row mine' : 'drop-row',
    h('span', 'drop-rank', rank),
    h('span', 'drop-name', name),
    h('span', 'drop-score', score),
  );

/** Top-left: a gold "#1" badge, the leader and their score, and your best. The dropdown lists the top 5. */
export const leaderPill = (board: Board | null): HTMLElement => {
  const pill = cornerPill('left');
  const top = board?.top.slice(0, TOP_SHOWN) ?? [];
  const first = top[0];
  if (!first) {
    pill.set([NOTHING_YET], [h('div', 'drop-title', "TODAY'S TOP SCORES"), h('div', 'drop-note', NOTHING_YET)]);
    return pill.el;
  }
  const body = [h('div', 'drop-title', "TODAY'S TOP SCORES"), ...top.map((e) => row(`#${e.rank}`, e.username, String(e.score), e.mine))];
  if (board?.me && !top.some((e) => e.mine)) body.push(row(`#${board.me.rank}`, 'you', String(board.me.best), true));
  pill.set([h('span', 'rank-badge', '#1'), ` ${first.username} ${first.score}${board?.me ? ` \u00b7 You: ${board.me.best}` : ''}`], body);
  return pill.el;
};

/**
 * Top-right: the current mode's status. Team War shows both team totals with their marks; Solo Rush shows your best and
 * rank. The mission is not repeated here (it is in the panel). The dropdown has the full picture.
 */
export const statusPill = (info: ModeCardInfo & { hooks: HTMLElement[] }): { el: HTMLElement; show: (mode: GameMode) => void } => {
  const pill = cornerPill('right');
  return {
    el: pill.el,
    show: (mode) => {
      if (mode === 'team') {
        const empty = info.teams.up + info.teams.down <= 0;
        const summary = empty ? [NOTHING_YET] : [teamMark('up', 11), ` ${formatTotal(info.teams.up)} \u00b7 `, teamMark('down', 11), ` ${formatTotal(info.teams.down)}`];
        pill.set(summary, [...teamWarView(info), ...info.hooks]);
      } else {
        const me = info.board?.me;
        pill.set([me && info.board ? `Best ${me.best} \u00b7 Rank #${me.rank} of ${info.board.players}` : NOTHING_YET], [...soloView(info), ...info.hooks]);
      }
    },
  };
};
