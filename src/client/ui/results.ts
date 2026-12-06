import type { Board } from '../../shared/api.ts';
import { MODE_INFO } from '../../shared/mode.ts';
import type { GameMode } from '../../shared/mode.ts';
import { skinById } from '../../shared/skins.ts';
import type { SkinId } from '../../shared/skins.ts';
import { TUNING } from '../../shared/snake/tuning.ts';
import { TEAM_INFO, underdogLabel } from '../../shared/team.ts';
import type { Team } from '../../shared/team.ts';
import { button, h, hn } from './dom.ts';
import { icon, teamMark } from './icons.ts';
import { showScreen } from './overlay.ts';
import { skinSwatch } from './splashExtras.ts';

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

/** What tapping Post my run came to: message is the error to show when it did not post. */
export type PostOutcome = { ok: boolean; bounty: boolean; message: string };

export const POSTED_TEXT = 'Posted \u00b7 your ghost is a bounty';

const pill = (kind: string, ...kids: (string | Node)[]): HTMLElement => hn('span', `res-pill ${kind}`, ...kids);

/** The pills known the moment the round ends: bonuses, the mission, the underdog boost. */
const basePills = (r: RoundResult): HTMLElement[] => {
  const out: HTMLElement[] = [];
  if (r.survivor > 0) out.push(pill('gold', `Survivor +${r.survivor}`));
  if (r.bounty > 0) out.push(pill('gold', `Bounty x${r.bounty} +${r.bounty * TUNING.bonus.bounty}`));
  if (r.revenge > 0) out.push(pill('hot', `Revenge x${r.revenge} +${r.revenge * TUNING.bonus.revenge}`));
  if (r.mission.done) out.push(pill('good', icon('check', 12), ' Mission complete'));
  if (r.underdog) out.push(pill('team', underdogLabel()));
  return out;
};

/** Pills that arrive with the server's answer: the team bar and new skins. */
const latePills = (r: RoundResult, x: ResultsExtras): HTMLElement[] => {
  const out: HTMLElement[] = [];
  if (r.mode === 'team' && x.team && x.teamAdded > 0) out.push(pill(`team team-${x.team}`, teamMark(x.team, 11), ` +${x.teamAdded} for ${TEAM_INFO[x.team].name}`));
  for (const id of x.newSkins) {
    const def = skinById(id);
    out.push(pill('skin', skinSwatch(def, 16), ` New skin: ${def.name}`));
  }
  return out;
};

const statCell = (label: string, value: number): { cell: HTMLElement; num: HTMLElement } => {
  const cell = h('div', 'res-stat');
  const num = h('div', 'res-stat-value', String(value));
  cell.append(num, h('div', 'res-stat-label', label));
  return { cell, num };
};

/** Top 3 today as compact rows, and the same thing as one line for screens too short for rows. */
const topBlock = (board: Board | null, note: string): HTMLElement => {
  const box = h('div', 'res-top');
  const head = h('div', 'res-top-head');
  head.append(h('span', '', 'TOP 3 TODAY'));
  if (board?.me && !board.top.slice(0, 3).some((e) => e.mine)) head.append(h('span', 'res-top-me', `You #${board.me.rank} \u00b7 ${board.me.best}`));
  box.append(head);
  const first = board?.top[0];
  if (!board || !first) {
    box.append(h('div', 'res-top-note', board ? 'No scores yet. Be the first.' : note || 'Sending your score...'));
    return box;
  }
  for (const e of board.top.slice(0, 3)) {
    const row = h('div', e.mine ? 'res-row mine' : 'res-row');
    row.append(h('span', 'res-row-rank', String(e.rank)), h('span', 'res-row-name', `u/${e.username}`), h('span', 'res-row-score', String(e.score)));
    box.append(row);
  }
  // Shown instead of the rows when the screen is short.
  box.append(h('div', 'res-top-one', `#1  u/${first.username}  ${first.score}`));
  return box;
};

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

/** The results screen. Returns a function that fills in the board, the server's score, the team and new skins once the server has answered. */
export const showResults = (r: RoundResult, onAgain: () => void, onHome: () => void): ((board: Board | null, note?: string, extras?: ResultsExtras) => void) => {
  const root = h('div', 'results');
  const card = h('div', 'res-card');
  const body = h('div', 'res-body');
  body.append(h('div', 'res-mode', `${MODE_INFO[r.mode].label} \u00b7 ROUND COMPLETE`), h('div', 'res-rank', `#${r.rank} of ${r.of}`));
  const stats = h('div', 'res-stats');
  let scoreEl: HTMLElement | null = null;
  for (const [label, value] of [['BEST LENGTH', Math.round(r.peak)], ['KILLS', r.kills], ['SNIPS', r.snips], ['LIVES', r.lives], ['SCORE', r.score]] as const) {
    const { cell, num } = statCell(label, value);
    if (label === 'SCORE') scoreEl = num;
    stats.append(cell);
  }
  const pills = h('div', 'res-pills');
  const early = basePills(r);
  pills.append(...early);
  let top = topBlock(null, 'Sending your score...');
  body.append(stats, pills, top);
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
    pills.replaceChildren(...early, ...latePills(r, extras));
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
