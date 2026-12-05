import type { Board } from '../../shared/api.ts';
import { button, h } from './dom.ts';
import { lifeFlames, showScreen } from './overlay.ts';

/** The pieces the server-driven part of the title screen is made of. */
export type TitleExtras = {
  /** Yesterday's winner, your ghost's kills, your streak. */
  hooks: HTMLElement[];
  teamPicker: HTMLElement;
  teamBar: HTMLElement;
  skins: HTMLElement;
};

export type TitleInfo = { headline: string; mission: string; board: Board | null; extras: TitleExtras };

const isTouch = (): boolean => window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

const BADGES = ['gold', 'silver', 'bronze'] as const;

/** Today's top scores as a card: gold, silver and bronze badges for the podium, then the rest. */
const scoresCard = (board: Board | null): HTMLElement => {
  const card = h('div', 'tcard scores');
  card.append(h('div', 'panel-title', "TODAY'S TOP SCORES"));
  if (!board || board.top.length === 0) {
    card.append(h('div', 'panel-note', board ? 'No scores yet. Be the first.' : 'Loading...'));
    return card;
  }
  const row = (rank: string, cls: string, name: string, score: number, mine: boolean): HTMLElement => {
    const el = h('div', `score-row ${cls}${mine ? ' mine' : ''}`);
    el.append(h('span', 'pod-badge', rank), h('span', 'score-name', name), h('span', 'score-value', String(score)));
    return el;
  };
  for (const e of board.top.slice(0, 5)) {
    const medal = BADGES[e.rank - 1];
    card.append(row(String(e.rank), medal ? `medal ${medal}` : 'plain', `u/${e.username}`, e.score, e.mine));
  }
  if (board.me && !board.top.slice(0, 5).some((e) => e.mine)) card.append(row(`#${board.me.rank}`, 'plain mine-row', 'you', board.me.best, true));
  return card;
};

const controlsText = (): string =>
  isTouch() ? 'Left thumb: steer  \u00b7  Hold right: boost  \u00b7  LUNGE button' : 'Mouse: steer  \u00b7  Hold click / Space: boost  \u00b7  Right-click / Shift: lunge';

/**
 * The title screen. Wide screens: top scores on the left, the main card in the middle, the team battle on the right.
 * Phones: title, card, top 3, team battle, then PLAY. Every panel is a dark blurred card, so the snakes fighting behind
 * it can never make text hard to read.
 */
export const showTitle = (username: string, onPlay: () => void, info: TitleInfo): void => {
  const el = h('div', 'splash title-screen');
  el.append(h('h1', 'title', 'VIPER RUSH'));
  const grid = h('div', 'title-grid');

  const main = h('div', 'tcard main-card');
  main.append(h('div', 'tagline', 'eat. boost. snip.'));
  const line = h('div', 'daily-line');
  line.append(lifeFlames(), h('span', '', info.headline));
  main.append(line, h('div', 'mission', info.mission));
  for (const x of info.extras.hooks) main.append(x);
  main.append(info.extras.skins);
  main.append(button(`PLAY as u/${username}`, 'play-btn in-card', onPlay));

  const teams = h('div', 'tcard teams');
  teams.append(h('div', 'panel-title', 'TEAM BATTLE'), info.extras.teamBar, info.extras.teamPicker);

  grid.append(scoresCard(info.board), main, teams);
  el.append(grid);
  // On phones the PLAY button comes last, under the top 3 and the teams.
  el.append(button(`PLAY as u/${username}`, 'play-btn play-dock', onPlay));
  el.append(h('div', 'controls-strip', controlsText()));
  showScreen(el);
};
