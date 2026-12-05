import type { Board } from '../../shared/api.ts';
import { MODES, MODE_INFO } from '../../shared/mode.ts';
import type { GameMode } from '../../shared/mode.ts';
import { TEAM_INFO, isUnderdog, underdogLabel } from '../../shared/team.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { getMode, setMode } from '../mode.ts';
import { h } from './dom.ts';
import { teamBar } from './splashExtras.ts';

export type ModeCardInfo = { board: Board | null; team: Team | null; teams: TeamTotals };

/** Team War: the tug-of-war bar, your team badge, and the underdog tag when your side is behind. */
const teamWarView = (info: ModeCardInfo): HTMLElement[] => {
  const out: HTMLElement[] = [teamBar(info.teams, info.team)];
  if (info.team) {
    const badge = h('div', 'team-line');
    badge.append(h('span', `team-badge team-${info.team}`, `${TEAM_INFO[info.team].emoji} ${TEAM_INFO[info.team].name.toUpperCase()}`));
    if (isUnderdog(info.team, info.teams)) badge.append(h('span', 'underdog-tag', underdogLabel()));
    out.push(badge, h('div', 'panel-note', 'Locked for today'));
  } else {
    out.push(h('div', 'team-ask', "Press Play and you'll be drafted to the team that's behind."));
  }
  return out;
};

const soloCell = (label: string, value: string): HTMLElement => {
  const cell = h('div', 'solo-stat');
  cell.append(h('div', 'solo-value', value), h('div', 'solo-label', label));
  return cell;
};

/** Solo Rush: your day so far. These rounds count for the daily board only. */
const soloView = (info: ModeCardInfo): HTMLElement[] => {
  const me = info.board?.me;
  const row = h('div', 'solo-stats');
  row.append(
    soloCell('BEST SCORE TODAY', me ? String(me.best) : '\u2013'),
    soloCell('BEST KILLS TODAY', me ? String(me.kills) : '\u2013'),
    soloCell('DAILY RANK', me && info.board ? `#${me.rank} of ${info.board.players}` : 'unranked'),
  );
  return [row, h('div', 'panel-note', 'No team. Your score counts for the daily board.')];
};

/**
 * The right-hand title card: two pill tabs (Team War, Solo Rush) and the view for the chosen one. The choice is
 * remembered for next time. Both modes play in the same arena.
 */
export const modeCard = (info: ModeCardInfo): HTMLElement => {
  const card = h('div', 'tcard teams');
  const tabs = h('div', 'mode-tabs');
  const body = h('div', 'mode-body');
  const buttons = new Map<GameMode, HTMLButtonElement>();
  const show = (mode: GameMode): void => {
    for (const [m, b] of buttons) b.classList.toggle('on', m === mode);
    body.replaceChildren(...(mode === 'team' ? teamWarView(info) : soloView(info)));
  };
  for (const mode of MODES) {
    const b = h('button', 'mode-tab', `${MODE_INFO[mode].emoji} ${MODE_INFO[mode].label}`);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      setMode(mode);
      show(mode);
    });
    buttons.set(mode, b);
    tabs.append(b);
  }
  card.append(tabs, body);
  show(getMode());
  return card;
};
