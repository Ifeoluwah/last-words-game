import type { Board } from '../../shared/api.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { button, h } from './dom.ts';
import { getMode, setMode } from '../mode.ts';
import { modeToggle, playLabel, statusCard } from './modeCard.ts';
import { lifeFlames, showScreen } from './overlay.ts';

/** The pieces the server-driven part of the title screen is made of. */
export type TitleExtras = {
  /** Yesterday's winner, your ghost's kills, your streak. */
  hooks: HTMLElement[];
  /** The little palette button in the top-left corner. */
  skinButton: HTMLElement;
};

export type TitleInfo = { headline: string; mission: string; board: Board | null; team: Team | null; teams: TeamTotals; extras: TitleExtras };

const isTouch = (): boolean => window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

const BADGES = ['gold', 'silver', 'bronze'] as const;

/** Today's top 3 (gold, silver, bronze), a divider, and where you stand. */
const scoresCard = (board: Board | null): HTMLElement => {
  const card = h('div', 'tcard scores');
  card.append(h('div', 'panel-title', "TODAY'S TOP SCORES"));
  const top = board?.top.slice(0, 3) ?? [];
  if (top.length === 0) card.append(h('div', 'panel-note', board ? 'No scores yet. Be the first.' : 'Loading...'));
  for (const e of top) {
    const row = h('div', `score-row medal ${BADGES[e.rank - 1] ?? ''}${e.mine ? ' mine' : ''}`);
    row.append(h('span', 'pod-badge', String(e.rank)), h('span', 'score-name', `u/${e.username}`), h('span', 'score-value', String(e.score)));
    card.append(row);
  }
  card.append(h('div', 'divider'));
  card.append(h('div', 'your-best', board?.me ? `Your best today: ${board.me.best} (rank #${board.me.rank})` : 'Your best today: none yet'));
  return card;
};

const controlsText = (): string =>
  isTouch() ? 'Left thumb: steer  \u00b7  Hold right: boost  \u00b7  LUNGE button' : 'Mouse: steer  \u00b7  Hold click / Space: boost  \u00b7  Right-click / Shift: lunge';

/**
 * The title screen. Wide screens: top scores on the left, the main card in the middle, the mode status card on the right.
 * Phones: title, main card (mode toggle and PLAY), then the status card and the top scores. Every card is dark and blurred, so the snakes fighting
 * behind it can never make text hard to read.
 */
export const showTitle = (username: string, onPlay: () => void, info: TitleInfo): void => {
  const el = h('div', 'splash title-screen');
  el.append(info.extras.skinButton, h('h1', 'title', 'VIPER RUSH'));
  const grid = h('div', 'title-grid');

  const main = h('div', 'tcard main-card');
  main.append(h('div', 'tagline', 'eat. boost. snip.'));
  const line = h('div', 'daily-line');
  line.append(lifeFlames(), h('span', '', info.headline));
  main.append(line, h('div', 'mission', info.mission));
  for (const x of info.extras.hooks) main.append(x);
  // The mode toggle sits right above PLAY; PLAY says which mode it starts, and the right card shows that mode's status.
  const status = statusCard({ board: info.board, team: info.team, teams: info.teams });
  const play = button(playLabel(getMode()), 'play-btn', onPlay);
  main.append(
    modeToggle(getMode(), (mode) => {
      setMode(mode);
      play.textContent = playLabel(mode);
      status.show(mode);
    }),
    play,
    h('div', 'as-line', `as u/${username}`),
  );
  status.show(getMode());

  grid.append(scoresCard(info.board), main, status.el);
  el.append(grid);
  const strip = h('div', 'controls-strip');
  strip.append(h('span', 'controls-pill', controlsText()));
  el.append(strip);
  showScreen(el);
};
