import type { Board } from '../../shared/api.ts';
import { MODES, MODE_INFO } from '../../shared/mode.ts';
import type { GameMode } from '../../shared/mode.ts';
import { TEAM_INFO, formatTotal, isUnderdog, underdogLabel, upShare } from '../../shared/team.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { h, hn } from './dom.ts';
import { icon, teamMark } from './icons.ts';

export type ModeCardInfo = { board: Board | null; team: Team | null; teams: TeamTotals };

/** "PLAY TEAM WAR" / "PLAY SOLO RUSH": the button says what you are about to play. */
export const playLabel = (mode: GameMode): string => `PLAY ${MODE_INFO[mode].label}`;

/**
 * The segmented toggle that sits right above the PLAY button (a recessed pill; the active option is white with an emerald mark). `onChange` runs after the choice is made, so the caller
 * can remember it and update the button and the status card.
 */
export const modeToggle = (current: GameMode, onChange: (mode: GameMode) => void): HTMLElement => {
  const seg = h('div', 'mode-seg');
  const buttons = new Map<GameMode, HTMLButtonElement>();
  const mark = (mode: GameMode): void => {
    for (const [m, b] of buttons) {
      b.classList.toggle('on', m === mode);
      b.setAttribute('aria-pressed', String(m === mode));
    }
  };
  for (const mode of MODES) {
    const b = h('button', 'mode-opt', MODE_INFO[mode].label);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      mark(mode);
      onChange(mode);
    });
    buttons.set(mode, b);
    seg.append(b);
  }
  mark(current);
  return seg;
};

/** A full-width tug-of-war bar with each team's total at its own end. A team on 0 still keeps a sliver of its colour. */
const SLIVER = 0.05;
const tugBar = (totals: TeamTotals, mine: Team | null): HTMLElement => {
  const row = h('div', 'tug');
  const track = h('div', 'team-track');
  const up = h('div', mine === 'up' ? 'team-fill up mine' : 'team-fill up');
  up.style.width = `${Math.round(Math.min(1 - SLIVER, Math.max(SLIVER, upShare(totals))) * 100)}%`;
  track.append(up, h('div', mine === 'down' ? 'team-fill down mine' : 'team-fill down'));
  const ends = h('div', 'tug-ends');
  ends.append(
    hn('span', 'tug-end team-side-up', teamMark('up', 13), ` ${formatTotal(totals.up)}`),
    hn('span', 'tug-end team-side-down', teamMark('down', 13), ` ${formatTotal(totals.down)}`),
  );
  row.append(ends, track);
  return row;
};

/** Team War: the bar and one status pill (plus the underdog tag, only when your team is behind). */
export const teamWarView = (info: ModeCardInfo): HTMLElement[] => {
  const pill = info.team
    ? hn('div', `status-pill team-${info.team}`, icon('lock', 14), ' YOUR TEAM ', teamMark(info.team, 11), ` ${TEAM_INFO[info.team].short}`)
    : h('div', 'status-pill', "You'll be drafted to the side that needs you.");
  const out = [h('div', 'panel-title', 'DAILY TEAM WAR'), tugBar(info.teams, info.team), pill];
  if (isUnderdog(info.team, info.teams)) out.push(h('div', 'underdog-tag', underdogLabel()));
  return out;
};

const soloRow = (label: string, value: string): HTMLElement => {
  const row = h('div', 'solo-stat');
  row.append(h('div', 'solo-label', label), h('div', 'solo-value', value));
  return row;
};

/** Solo Rush: your day so far. */
export const soloView = (info: ModeCardInfo): HTMLElement[] => {
  const me = info.board?.me;
  const stats = h('div', 'solo-stats');
  stats.append(
    soloRow('Best score today', me ? String(me.best) : '\u2013'),
    soloRow('Best kills', me ? String(me.kills) : '\u2013'),
    soloRow('Daily rank', me && info.board ? `#${me.rank} of ${info.board.players}` : 'unranked'),
  );
  return [h('div', 'panel-title', 'SOLO RUSH STATS'), stats];
};
