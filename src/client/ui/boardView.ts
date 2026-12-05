import type { Board } from '../../shared/api.ts';
import { h } from './dom.ts';

const row = (rank: string, name: string, score: string, mine: boolean): HTMLElement => {
  const el = h('div', mine ? 'board-row mine' : 'board-row');
  el.append(h('span', 'board-rank', rank), h('span', 'board-name', name), h('span', 'board-score', score));
  return el;
};

/** Today's top 10, and your own place under it if you are further down. All text goes in as text. */
export const renderBoard = (board: Board | null, note = ''): HTMLElement => {
  const el = h('div', 'board');
  el.append(h('div', 'board-title', "TODAY'S TOP SCORES"));
  if (!board) {
    el.append(h('div', 'board-note', note || 'Loading...'));
    return el;
  }
  if (board.top.length === 0) el.append(h('div', 'board-note', 'No scores yet. Be the first.'));
  for (const e of board.top) el.append(row(String(e.rank), `u/${e.username}`, String(e.score), e.mine));
  const inTop = board.top.some((e) => e.mine);
  if (board.me && !inTop) el.append(row(`#${board.me.rank}`, 'you', String(board.me.best), true));
  else if (!board.me && note) el.append(h('div', 'board-note', note));
  return el;
};
