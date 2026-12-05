import { TEAMS, TEAM_INFO } from '../../shared/team.ts';
import type { Team } from '../../shared/team.ts';
import { button, h, overlay } from './dom.ts';

/** Shown when you press PLAY without a team today. The answer is final for the day, so it asks once. null: "choose for me". */
export const askTeam = (): Promise<Team | null> =>
  new Promise((resolve) => {
    const back = h('div', 'skin-modal');
    const box = h('div', 'tcard skin-box team-prompt');
    const done = (t: Team | null): void => {
      back.remove();
      resolve(t);
    };
    box.append(h('div', 'panel-title', 'PICK YOUR SIDE'), h('div', 'panel-note', "You stay on it for today. It can't be changed."));
    const row = h('div', 'team-buttons');
    for (const t of TEAMS) row.append(button(`${TEAM_INFO[t].emoji} ${TEAM_INFO[t].short}`, `team-btn team-btn-${t}`, () => done(t)));
    box.append(row, button('Choose for me', 'link-btn', () => done(null)));
    back.append(box);
    overlay().append(back);
  });
