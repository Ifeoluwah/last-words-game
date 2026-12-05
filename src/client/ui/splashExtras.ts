import { SKINS, progressText } from '../../shared/skins.ts';
import type { Career, SkinDef, SkinId } from '../../shared/skins.ts';
import { TEAMS, TEAM_INFO, formatTotal, resultLine, upShare } from '../../shared/team.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { css } from '../../shared/theme.ts';
import { h, toast } from './dom.ts';

/** "⬆️ 48,210 vs ⬇️ 51,775" with a bar that shows who is ahead. */
export const teamBar = (totals: TeamTotals, mine: Team | null): HTMLElement => {
  const el = h('div', 'team-bar');
  el.append(h('div', 'team-totals', `${TEAM_INFO.up.emoji} ${formatTotal(totals.up)} vs ${TEAM_INFO.down.emoji} ${formatTotal(totals.down)}`));
  const bar = h('div', 'team-track');
  const up = h('div', mine === 'up' ? 'team-fill up mine' : 'team-fill up');
  up.style.width = `${Math.round(upShare(totals) * 100)}%`;
  const down = h('div', mine === 'down' ? 'team-fill down mine' : 'team-fill down');
  bar.append(up, down);
  el.append(bar);
  return el;
};

/** Two big team buttons, or (once chosen) a line saying which side you are on today. */
export const teamPicker = (team: Team | null, onPick: (t: Team) => void): HTMLElement => {
  const el = h('div', 'team-picker');
  if (team) {
    el.append(h('div', `team-you team-${team}`, `You're on ${TEAM_INFO[team].emoji} ${TEAM_INFO[team].name} today`));
    return el;
  }
  el.append(h('div', 'team-ask', 'Pick a side for today (or just press Play)'));
  const row = h('div', 'team-buttons');
  for (const t of TEAMS) {
    const b = h('button', `team-btn team-btn-${t}`, `${TEAM_INFO[t].emoji} ${TEAM_INFO[t].short}`);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onPick(t);
    });
    row.append(b);
  }
  el.append(row);
  return el;
};

/** A procedural swatch for a skin: its body colours as a gradient, with its glow as the outline. */
export const skinSwatch = (def: SkinDef, size = 40): HTMLElement => {
  const sw = h('div', `swatch deco-${def.deco}`);
  sw.style.width = `${size}px`;
  sw.style.height = `${size}px`;
  sw.style.background = `linear-gradient(135deg, ${css(def.body[0])}, ${css(def.body[1])})`;
  if (def.glow) sw.style.boxShadow = `0 0 10px ${css(def.glow)}`;
  if (def.deco === 'crown') sw.textContent = '\u{1F451}';
  return sw;
};

/** The row of skins. Tap an unlocked one to wear it; a locked one tells you how to earn it. */
export const skinRow = (unlocked: readonly SkinId[], equipped: SkinId, career: Career, onEquip: (id: SkinId) => void): HTMLElement => {
  const row = h('div', 'skin-row');
  for (const def of SKINS) {
    const open = unlocked.includes(def.id);
    const cell = h('button', `skin-cell${def.id === equipped ? ' on' : ''}${open ? '' : ' locked'}`);
    cell.type = 'button';
    cell.title = def.name;
    cell.append(skinSwatch(def));
    cell.addEventListener('click', (e) => {
      e.stopPropagation();
      if (open) {
        onEquip(def.id);
        for (const c of Array.from(row.children)) c.classList.remove('on');
        cell.classList.add('on');
        toast(`${def.name} equipped`, true);
      } else {
        const p = progressText(def, career);
        toast(`${def.how}${p ? ` (${p})` : ''}`);
      }
    });
    row.append(cell);
  }
  return row;
};

export type HookInfo = { ghostKills: number; streak: number; yesterday: { winner: Team | null; dayNumber: number } | null };

/** Why come back: your ghost's kills, your streak, and who won yesterday. */
export const hookLines = (info: HookInfo): HTMLElement[] => {
  const out: HTMLElement[] = [];
  if (info.yesterday) out.push(h('div', 'hook', resultLine(info.yesterday.dayNumber, info.yesterday.winner)));
  if (info.ghostKills > 0) out.push(h('div', 'hook ghost', `Your ghost killed ${info.ghostKills} ${info.ghostKills === 1 ? 'Redditor' : 'Redditors'} since your last visit`));
  if (info.streak >= 2) out.push(h('div', 'hook streak', `Played ${info.streak} days in a row`));
  return out;
};
