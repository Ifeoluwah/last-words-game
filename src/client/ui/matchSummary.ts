import type { PrivateMode } from '../../shared/privateRoom.ts';
import { modeLabel } from '../friend.ts';
import { button, h, hn } from './dom.ts';
import { icon } from './icons.ts';
import { showScreen } from './overlay.ts';

export type SummaryInfo = { mode: PrivateMode; me: string; myScore: number; friend: string };

export type SummaryHandle = {
  /** Your friend's score arrived (null: it never did). */
  setFriendScore: (score: number | null) => void;
  /** A line under the buttons ("Waiting for the host…", "Your friend left."). */
  say: (text: string) => void;
  /** Rematch can no longer happen (your friend left). */
  disableRematch: () => void;
};

/**
 * The friend match summary at 0:00: both scores (and the team total in Co-op, or who won in Rivalry), with Rematch and
 * Home. Friend scores never go to the daily board, so there is no board here.
 */
export const showMatchSummary = (info: SummaryInfo, onRematch: () => void, onHome: () => void): SummaryHandle => {
  const root = h('div', 'results');
  const card = h('div', 'res-card fr-summary');
  const head = hn('div', 'res-head', h('div', 'res-mode', `FRIEND MATCH · ${modeLabel(info.mode).toUpperCase()}`), h('span', 'beta-pill', 'BETA'));
  const row = (name: string, score: string, cls: string): { el: HTMLElement; value: HTMLElement } => {
    const value = h('span', 'fr-score', score);
    return { el: hn('div', `fr-score-row ${cls}`, h('span', 'fr-score-name', name), value), value };
  };
  const mine = row(`u/${info.me}`, String(info.myScore), 'me');
  const theirs = row(`u/${info.friend}`, '…', 'friend');
  const total = row(info.mode === 'coop' ? 'TEAM TOTAL' : '', info.mode === 'coop' ? '…' : '', 'total');
  const note = h('div', 'fr-note');
  const home = button('', 'res-home', onHome);
  home.replaceChildren(icon('home', 16), ' HOME');
  const again = button('REMATCH', 'play-btn res-again', onRematch);
  card.append(head, hn('div', 'fr-scores', mine.el, theirs.el, total.el), hn('div', 'res-actions', home, again), note, h('div', 'fr-fine', "Friend matches don't count for the daily board, team totals or missions."));
  root.append(card);
  showScreen(root);
  return {
    setFriendScore: (score) => {
      theirs.value.textContent = score === null ? '—' : String(score);
      if (info.mode === 'coop') total.value.textContent = String(info.myScore + (score ?? 0));
      else if (score !== null) {
        total.el.querySelector('.fr-score-name')?.replaceChildren(info.myScore === score ? 'A DRAW' : info.myScore > score ? 'YOU WIN' : `u/${info.friend} WINS`);
      }
    },
    say: (text) => {
      note.textContent = text;
    },
    disableRematch: () => {
      again.disabled = true;
    },
  };
};
