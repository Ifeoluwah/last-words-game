import { TUNING } from '../../shared/snake/tuning.ts';
import { TEAMS, TEAM_INFO } from '../../shared/team.ts';
import type { Team } from '../../shared/team.ts';
import { h, overlay } from './dom.ts';
import { teamMark } from './icons.ts';

/** Share of the animation spent shuffling before the result is shown. */
const SHUFFLE_SHARE = 0.45;

/** "DRAFTED: TEAM DOWNVOTE!" The team is already decided by the server; this is the reveal, about a second long. */
export const showDraft = (team: Team): Promise<void> =>
  new Promise((resolve) => {
    const el = h('div', 'draft');
    const line = h('div', 'draft-line shuffle', 'DRAFTING...');
    el.append(line);
    overlay().append(el);
    const total = TUNING.team.draftSeconds * 1000;
    let i = 0;
    const flip = window.setInterval(() => {
      const t = TEAMS[++i % TEAMS.length] ?? 'up';
      line.replaceChildren(teamMark(t, 30), ` ${TEAM_INFO[t].short}`);
      line.className = `draft-line shuffle team-${t}`;
    }, 80);
    window.setTimeout(() => {
      window.clearInterval(flip);
      line.replaceChildren(`DRAFTED: `, teamMark(team, 30), ` ${TEAM_INFO[team].name.toUpperCase()}!`);
      line.className = `draft-line done team-${team}`;
    }, total * SHUFFLE_SHARE);
    window.setTimeout(() => {
      el.remove();
      resolve();
    }, total);
  });
