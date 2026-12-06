import type { Board } from '../../shared/api.ts';
import { MODE_INFO } from '../../shared/mode.ts';
import type { GameMode } from '../../shared/mode.ts';
import type { SkinId } from '../../shared/skins.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { button, h } from './dom.ts';
import { icon } from './icons.ts';
import { showScreen } from './overlay.ts';
import { combinedPill, statCell, teamStrip, topBlock } from './resultsParts.ts';

export type RoundResult = {
  rank: number;
  of: number;
  peak: number;
  kills: number;
  snips: number;
  score: number;
  activeSeconds: number;
  lives: number;
  /** Points for surviving to 0:00 with lives left. */
  survivor: number;
  bounty: number;
  revenge: number;
  mission: { text: string; done: boolean };
  /** Which mode this round was played in, and whether the underdog bonus applied (Team War only). */
  mode: GameMode;
  underdog: boolean;
};

/** What the results screen learns from the server a moment after it appears. */
export type ResultsExtras = {
  teams: TeamTotals;
  team: Team | null;
  /** What the round put on your team's bar: 0 in Solo Rush, or when the round was not counted. */
  teamAdded: number;
  /** The server's final score, when it accepted the round. */
  score: number | null;
  newSkins: SkinId[];
  /** You have already posted a run today. */
  posted: boolean;
  /** The round was accepted, so there is a run to post. */
  canPost: boolean;
  onPost: () => Promise<PostOutcome>;
};

/** What tapping `Post my run` came to: `message` is the error to show when it did not post. */
export type PostOutcome = { ok: boolean; bounty: boolean; message: string };

export const POSTED_TEXT = 'Posted \u00b7 your ghost is a bounty';

/**
 * Make the card fit the screen without scrolling: first tighten the spacing, then (still too tall) turn the top three into one line.
 * The action buttons sit outside the scrolling part, so they stay in view whatever happens.
 */
const fit = (card: HTMLElement, body: HTMLElement): void => {
  card.classList.remove('tight', 'compact');
  const over = (): boolean => body.scrollHeight > body.clientHeight + 1;
  if (!over()) return;
  card.classList.add('tight');
  if (over()) card.classList.add('compact');
};

/**
 * The results screen. Returns a function that fills in the board, the server's score, the team bar and new skins once the
 * server has answered. Desktop: two columns (stats and pill | top 3 and team bar). Phones: one column.
 */
export const showResults = (r: RoundResult, onAgain: () => void, onHome: () => void): ((board: Board | null, note?: string, extras?: ResultsExtras) => void) => {
  const root = h('div', 'results');
  const card = h('div', 'res-card');
  const body = h('div', 'res-body');
  const head = h('div', 'res-head');
  head.append(h('div', 'res-mode', `${MODE_INFO[r.mode].label} \u00b7 ROUND COMPLETE`), h('div', 'res-rank', `#${r.rank} of ${r.of}`));
  const stats = h('div', 'res-stats');
  let scoreEl: HTMLElement | null = null;
  for (const [label, value] of [['BEST LENGTH', Math.round(r.peak)], ['KILLS', r.kills], ['SNIPS', r.snips], ['LIVES', r.lives], ['SCORE', r.score]] as const) {
    const { cell, num } = statCell(label, value);
    if (label === 'SCORE') scoreEl = num;
    stats.append(cell);
  }
  const facts = { survivor: r.survivor, bounty: r.bounty, revenge: r.revenge, missionDone: r.mission.done, underdog: r.underdog };
  const pillSlot = h('div', 'res-pill-slot');
  const first = combinedPill(facts);
  if (first) pillSlot.append(first);
  const left = h('div', 'res-col');
  left.append(stats, pillSlot);
  let top = topBlock(null, 'Sending your score...');
  const teamSlot = h('div', 'res-team-slot');
  const right = h('div', 'res-col');
  right.append(top);
  if (r.mode === 'team') right.append(teamSlot);
  const cols = h('div', 'res-cols');
  cols.append(left, right);
  body.append(head, cols);
  const actions = h('div', 'res-actions');
  const home = button('', 'res-home', onHome);
  home.replaceChildren(icon('home', 16), ' HOME');
  actions.append(home, button('PLAY AGAIN', 'play-btn res-again', onAgain));
  // Present from the first frame (and off until the server has answered), so nothing moves when it enables.
  const post = button('Post my run', 'res-post', () => undefined);
  post.disabled = true;
  card.append(body, actions, post);
  root.append(card);
  showScreen(root);
  const refit = (): void => {
    if (root.isConnected) fit(card, body);
    else window.removeEventListener('resize', refit);
  };
  window.addEventListener('resize', refit);
  refit();
  // Once the font has loaded the text may be a little wider or taller.
  window.setTimeout(refit, 400);
  const apply = (board: Board | null, note: string, extras: ResultsExtras | undefined): void => {
    const next = topBlock(board, note);
    top.replaceWith(next);
    top = next;
    if (!extras) return;
    if (extras.score !== null && scoreEl) scoreEl.textContent = String(extras.score);
    pillSlot.replaceChildren(...[combinedPill(facts, extras.newSkins)].filter((p): p is HTMLElement => p !== null));
    if (r.mode === 'team') teamSlot.replaceChildren(teamStrip(extras.teams, extras.team, extras.teamAdded));
    if (extras.posted) {
      post.textContent = POSTED_TEXT;
      post.classList.add('done');
      return;
    }
    post.disabled = !extras.canPost;
    post.onclick = () => {
      post.disabled = true;
      post.textContent = 'Posting...';
      void extras.onPost().then((out) => {
        post.textContent = out.ok ? (out.bounty ? POSTED_TEXT : 'Posted') : out.message;
        if (out.ok) post.classList.add('done');
        else post.disabled = false;
      });
    };
  };
  return (board, note, extras) => {
    apply(board, note ?? '', extras);
    refit();
  };
};
