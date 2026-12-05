import type { SkinDef } from '../../shared/skins.ts';
import { TEAM_INFO, formatTotal, resultLine, upShare } from '../../shared/team.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { css } from '../../shared/theme.ts';
import { h } from './dom.ts';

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

export type HookInfo = { ghostKills: number; streak: number; yesterday: { winner: Team | null; dayNumber: number } | null };

/** Why come back: your ghost's kills, your streak, and who won yesterday. */
export const hookLines = (info: HookInfo): HTMLElement[] => {
  const out: HTMLElement[] = [];
  if (info.yesterday) out.push(h('div', 'hook', resultLine(info.yesterday.dayNumber, info.yesterday.winner)));
  if (info.ghostKills > 0) out.push(h('div', 'hook ghost', `Your ghost killed ${info.ghostKills} ${info.ghostKills === 1 ? 'Redditor' : 'Redditors'} since your last visit`));
  if (info.streak >= 2) out.push(h('div', 'hook streak', `Played ${info.streak} days in a row`));
  return out;
};
