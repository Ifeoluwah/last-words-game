import type { Board } from '../../shared/api.ts';
import { MODE_INFO } from '../../shared/mode.ts';
import type { GameMode } from '../../shared/mode.ts';
import { skinById } from '../../shared/skins.ts';
import type { SkinId } from '../../shared/skins.ts';
import { TUNING } from '../../shared/snake/tuning.ts';
import { TEAM_INFO, underdogLabel } from '../../shared/team.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { renderBoard } from './boardView.ts';
import { button, h, hn, overlay } from './dom.ts';
import { icon, teamMark } from './icons.ts';
import { skinSwatch, teamBar } from './splashExtras.ts';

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
  /** false once you have posted today. */
  canPost: boolean;
  onPost: () => Promise<string>;
};

let current: HTMLElement | null = null;

/** Put a full-screen card on the overlay, replacing the previous one. */
export const showScreen = (el: HTMLElement): void => {
  current?.remove();
  current = el;
  overlay().append(el);
};
const show = showScreen;

export const clearOverlay = (): void => {
  current?.remove();
  current = null;
};

/** Three small glowing life flames. */
export const lifeFlames = (): HTMLElement => {
  const el = h('span', 'flames');
  for (let i = 0; i < 3; i++) el.append(h('i'));
  return el;
};

export type DeathInfo = { by: string | null; length: number; best: number; lives: number };

/**
 * The small card after a failed reclaim. It stays until you respawn (button, Space or Enter) or the round ends.
 * `lastWords` is the optional chips and text box; skipping it is just tapping Respawn.
 */
export const showDeathCard = (info: DeathInfo, onRespawn: () => void, lastWords?: HTMLElement): void => {
  const el = h('div', 'death');
  const card = h('div', 'card');
  card.append(h('div', 'death-title', info.by ? `Killed by ${info.by}` : 'Hit the wall'));
  card.append(h('div', 'card-stats', `Length ${Math.round(info.length)}  \u00b7  Best ${Math.round(info.best)}`));
  const last = info.lives === 1;
  card.append(h('div', last ? 'lives-left last' : 'lives-left', `${info.lives} ${last ? 'life' : 'lives'} left`));
  if (lastWords) card.append(lastWords);
  card.append(button('Respawn', 'play-btn big', onRespawn));
  el.append(card);
  show(el);
};

const bonusLine = (r: RoundResult): HTMLElement[] => {
  const out: HTMLElement[] = [];
  if (r.survivor > 0) out.push(h('div', 'bonus', `Survivor bonus +${r.survivor}  (${r.lives} lives left)`));
  if (r.bounty > 0) out.push(h('div', 'bonus', `Bounty claimed x${r.bounty}  +${r.bounty * TUNING.bonus.bounty}`));
  if (r.revenge > 0) out.push(h('div', 'bonus revenge', `Revenge x${r.revenge}  +${r.revenge * TUNING.bonus.revenge}`));
  return out;
};
/** The results screen. Returns a function that fills in the board, team totals and new skins once the server has answered. */
export const showResults = (r: RoundResult, onAgain: () => void, onHome: () => void): ((board: Board | null, note?: string, extras?: ResultsExtras) => void) => {
  const el = h('div', 'splash');
  el.append(h('div', 'title small', 'ROUND OVER'));
  const modeLine = h('div', `mode-line mode-${r.mode}`, MODE_INFO[r.mode].label);
  if (r.underdog) modeLine.append(h('span', 'underdog-tag', underdogLabel()));
  el.append(modeLine, h('div', 'rank', `#${r.rank} of ${r.of}`));
  const stats = h('div', 'stats');
  let scoreEl: HTMLElement | null = null;
  for (const [label, value] of [['BEST LENGTH', Math.round(r.peak)], ['KILLS', r.kills], ['SNIPS', r.snips], ['LIVES', r.lives], ['SCORE', r.score]] as const) {
    const cell = h('div', 'stat');
    const num = h('div', 'stat-value', String(value));
    if (label === 'SCORE') scoreEl = num;
    cell.append(num, h('div', 'stat-label', label));
    stats.append(cell);
  }
  el.append(stats);
  for (const line of bonusLine(r)) el.append(line);
  el.append(h('div', r.mission.done ? 'mission done' : 'mission', r.mission.done ? `MISSION COMPLETE: ${r.mission.text}` : `Today's mission: ${r.mission.text}`));
  const unlockSlot = h('div', 'unlock-slot');
  el.append(unlockSlot);
  let boardEl = renderBoard(null, 'Sending your score...');
  el.append(boardEl);
  const teamSlot = h('div', 'team-slot');
  const postSlot = h('div', 'post-slot');
  el.append(teamSlot, postSlot);
  const actions = h('div', 'result-actions');
  const home = button('', 'ghost-btn home-btn', onHome);
  home.replaceChildren(icon('home', 16), ' Home');
  actions.append(button('PLAY AGAIN', 'play-btn big', onAgain), home);
  el.append(actions);
  show(el);
  return (board, note, extras) => {
    const next = renderBoard(board, note);
    boardEl.replaceWith(next);
    boardEl = next;
    if (!extras) return;
    if (extras.score !== null && scoreEl) scoreEl.textContent = String(extras.score);
    // Only Team War rounds touch the team bar.
    if (r.mode === 'team') {
      const added = extras.team && extras.teamAdded > 0 ? [hn('div', `team-added team-${extras.team}`, teamMark(extras.team, 14), ` +${extras.teamAdded} for ${TEAM_INFO[extras.team].name}`)] : [];
      teamSlot.replaceChildren(...added, teamBar(extras.teams, extras.team));
    }
    unlockSlot.replaceChildren(
      ...extras.newSkins.map((id) => {
        const def = skinById(id);
        const box = h('div', 'unlock');
        box.append(h('div', 'unlock-title', 'NEW SKIN UNLOCKED!'), skinSwatch(def, 56), h('div', 'unlock-name', def.name));
        return box;
      }),
    );
    const post = button(extras.canPost ? 'Post my run' : 'Run posted', 'ghost-btn', () => {
      post.disabled = true;
      post.textContent = 'Posting...';
      void extras.onPost().then((msg) => {
        post.textContent = msg;
      });
    });
    post.disabled = !extras.canPost;
    postSlot.replaceChildren(post);
  };
};

/** "TODAY: TAIL FRENZY" for a few seconds at the start of a round. */
export const showRoundBanner = (headline: string, blurb: string, lower = false): void => {
  const el = h('div', lower ? 'round-banner lower' : 'round-banner');
  el.append(h('div', 'banner-title', headline), h('div', 'banner-blurb', blurb));
  overlay().append(el);
  window.setTimeout(() => el.remove(), 3400);
};

/** Top-of-screen banner at round start: "TURBO DAY · +30% SPEED". Call `fade` once the player is moving. */
export const showModifierBanner = (text: string): { fade: () => void } => {
  const el = h('div', 'mod-banner', text);
  overlay().append(el);
  let gone = false;
  return {
    fade: () => {
      if (gone) return;
      gone = true;
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 500);
    },
  };
};
