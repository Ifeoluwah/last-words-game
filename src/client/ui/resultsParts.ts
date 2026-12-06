import type { Board } from '../../shared/api.ts';
import { skinById } from '../../shared/skins.ts';
import type { SkinId } from '../../shared/skins.ts';
import { TUNING } from '../../shared/snake/tuning.ts';
import { TEAM_INFO, formatTotal, underdogLabel, upShare } from '../../shared/team.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { h, hn } from './dom.ts';
import { icon, teamMark } from './icons.ts';
import { skinSwatch } from './splashExtras.ts';

/** What the round earned, as far as the pill is concerned. */
export type PillFacts = {
  survivor: number;
  bounty: number;
  revenge: number;
  missionDone: boolean;
  underdog: boolean;
};

/** One stat: a number over a small label. `num` is returned so the score can be updated when the server answers. */
export const statCell = (label: string, value: number): { cell: HTMLElement; num: HTMLElement } => {
  const cell = h('div', 'res-stat');
  const num = h('div', 'res-stat-value', String(value));
  cell.append(num, h('div', 'res-stat-label', label));
  return { cell, num };
};

/**
 * The single pill under the stats: "+90 Survivor · Mission complete". Everything the round earned goes in one slim pill,
 * parts separated by a dot. A new skin (known a moment later) joins it with a small swatch. Null when there is nothing to say.
 */
export const combinedPill = (f: PillFacts, newSkins: readonly SkinId[] = []): HTMLElement | null => {
  const parts: (string | Node)[][] = [];
  if (f.survivor > 0) parts.push([`+${f.survivor} Survivor`]);
  if (f.bounty > 0) parts.push([`+${f.bounty * TUNING.bonus.bounty} Bounty x${f.bounty}`]);
  if (f.revenge > 0) parts.push([`+${f.revenge * TUNING.bonus.revenge} Revenge x${f.revenge}`]);
  if (f.underdog) parts.push([underdogLabel()]);
  if (f.missionDone) parts.push([icon('check', 12), ' Mission complete']);
  for (const id of newSkins) {
    const def = skinById(id);
    parts.push([skinSwatch(def, 14), ` New skin: ${def.name}`]);
  }
  if (parts.length === 0) return null;
  const pill = h('div', 'res-pill');
  parts.forEach((p, i) => {
    if (i > 0) pill.append(h('span', 'res-dot', '\u00b7'));
    pill.append(hn('span', 'res-part', ...p));
  });
  return pill;
};

/** Top 3 today as compact rows, and the same thing as one line for screens too short for rows. */
export const topBlock = (board: Board | null, note: string): HTMLElement => {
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
  box.append(h('div', 'res-top-one', `#1  u/${first.username}  ${first.score}`));
  // Why a round did not count (too fast, no round started...), so a missing best is never a mystery.
  if (note) box.append(h('div', 'res-top-warn', `Not saved: ${note}`));
  return box;
};

/** The slim Team War bar: each side's total at its end, a thin tug-of-war track, and what this round added for your team. */
export const teamStrip = (totals: TeamTotals, mine: Team | null, added: number): HTMLElement => {
  const box = h('div', 'res-team');
  const head = h('div', 'res-team-head');
  const side = (team: Team): HTMLElement => hn('span', `res-team-side ${team}`, teamMark(team, 11), ` ${formatTotal(totals[team])}`);
  const mid = h('span', 'res-team-added', mine && added > 0 ? `+${added} for ${TEAM_INFO[mine].name}` : 'TEAM WAR');
  head.append(side('up'), mid, side('down'));
  const track = h('div', 'res-team-track');
  const up = h('div', 'res-team-fill up');
  up.style.width = `${Math.round(Math.min(0.94, Math.max(0.06, upShare(totals))) * 100)}%`;
  track.append(up, h('div', 'res-team-fill down'));
  box.append(head, track);
  return box;
};
