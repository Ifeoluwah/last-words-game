import type { Board } from '../../shared/api.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { BUILD_STAMP } from '../buildInfo.ts';
import { missingSprites } from '../loadReport.ts';
import { getMode, setMode } from '../mode.ts';
import { leaderPill, statusPill } from './cornerPills.ts';
import { button, h, hn } from './dom.ts';
import { openHelp } from './helpCard.ts';
import { icon } from './icons.ts';
import { modeToggle, playLabel } from './modeCard.ts';
import { showScreen } from './overlay.ts';
import { addTooltip } from './tooltip.ts';

/** The pieces the server-driven part of the title screen is made of. */
export type TitleExtras = {
  /** Yesterday's winner, your ghost's kills, your streak: shown in the status dropdown. */
  hooks: HTMLElement[];
  /** The 🎨 button in the top-left corner. */
  skinButton: HTMLElement;
};

export type TitleInfo = {
  /** "DAY 1 · TURBO DAY" */
  headline: string;
  /** "Survive Sudden Death" */
  mission: string;
  missionDone: boolean;
  board: Board | null;
  team: Team | null;
  teams: TeamTotals;
  extras: TitleExtras;
  /** The ? card's Play training button. */
  onHelp: () => void;
  /** "Play with a friend" under PLAY. */
  onFriend: () => void;
};

/** VIPER heavy and white, RUSH light and silver, an emerald hairline under both (all in CSS). */
const wordmark = (): HTMLElement => {
  const title = h('h1', 'title');
  title.append(h('span', 'wm-heavy', 'VIPER'), ' ', h('span', 'wm-light', 'RUSH'));
  return title;
};

/**
 * The title screen, a minimalist floating HUD: the wordmark over one glass panel (mode toggle, PLAY, and a row of
 * small pills for the day and the mission), a leaderboard pill in the top-left and a status pill in the top-right.
 * Both pills open a dropdown. The full leaderboard and stats live on the results screen.
 */
export const showTitle = (username: string, onPlay: () => void, info: TitleInfo): void => {
  const el = h('div', 'splash title-screen');
  const status = statusPill({ board: info.board, team: info.team, teams: info.teams, hooks: info.extras.hooks });

  const panel = h('div', 'hud-panel');
  const play = button('', 'play-btn', onPlay);
  const label = (mode: ReturnType<typeof getMode>): void => {
    play.replaceChildren(h('span', 'play-label', playLabel(mode)), h('span', 'play-as', `as u/${username}`));
  };
  label(getMode());
  panel.append(
    modeToggle(getMode(), (mode) => {
      setMode(mode);
      label(mode);
      status.show(mode);
    }),
    play,
  );
  // A quiet text link under PLAY (no new card): it opens the friend popover.
  const friend = button('', 'friend-link', info.onFriend);
  friend.append(h('span', 'friend-link-text', 'Play with a friend'), h('span', 'beta-pill', 'BETA'));
  panel.append(friend);
  const pills = h('div', 'pill-row');
  // Micro-labels, drawn in capitals by the stylesheet. The mission appears here once and nowhere else on the screen.
  pills.append(h('span', 'mini-pill', info.headline), h('span', 'mini-pill mission-pill', `${info.missionDone ? 'Mission done' : 'Mission'} \u00b7 ${info.mission}`));
  panel.append(pills);
  status.show(getMode());

  const help = hn('button', 'help-btn', icon('help', 18));
  help.type = 'button';
  help.setAttribute('aria-label', 'How to play');
  addTooltip(help, () => 'How to play');
  help.addEventListener('click', (e) => {
    e.stopPropagation();
    openHelp(info.onHelp);
  });
  // The home screen holds only this: corner buttons, the two top pills, the title and the console. How to play is in the ? card.
  el.append(info.extras.skinButton, help, leaderPill(info.board), status.el, wordmark(), panel);
  // Playtest builds say which build they are, so nobody has to guess whether a change has arrived.
  // (And, if a sprite file did not arrive and the built-in art stepped in, which one.)
  if (BUILD_STAMP) el.append(h('div', 'build-stamp', `build ${BUILD_STAMP}${missingSprites().length ? ` / sprite files missing: ${missingSprites().join(', ')}` : ''}`));
  showScreen(el);
};
