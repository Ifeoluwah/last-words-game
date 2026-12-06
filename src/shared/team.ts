import { TUNING } from './snake/tuning.ts';
import type { ThemeColor } from './theme.ts';

/** The two daily teams. Everyone who plays picks one for the day; round scores add to the team total. */
export type Team = 'up' | 'down';

export const TEAMS: readonly Team[] = ['up', 'down'];

/** `commentEmoji` is only for text posted to Reddit comments. The UI draws a team mark (ui/icons.ts) instead. */
export type TeamInfo = { name: string; short: string; commentEmoji: string; color: ThemeColor };

export const TEAM_INFO: Record<Team, TeamInfo> = {
  up: { name: 'Team Upvote', short: 'UPVOTE', commentEmoji: '\u2B06\uFE0F', color: 'upvote' },
  down: { name: 'Team Downvote', short: 'DOWNVOTE', commentEmoji: '\u2B07\uFE0F', color: 'downvote' },
};

export const parseTeam = (v: unknown): Team | null => (v === 'up' || v === 'down' ? v : null);

export type TeamTotals = { up: number; down: number };

/** Team War draft: the team with the lower total today. A tie is settled by `rand` (0..1), so tests can pin it. */
export const draftTeam = (totals: TeamTotals, rand: number): Team => (totals.up === totals.down ? (rand < 0.5 ? 'up' : 'down') : totals.up < totals.down ? 'up' : 'down');
/** Is this team strictly behind the other on today's totals? Underdogs score extra in Team War. */
export const isUnderdog = (team: Team | null, totals: TeamTotals): boolean => team !== null && totals[team] < totals[team === 'up' ? 'down' : 'up'];
/** "+20% UNDERDOG", from the config. */
export const underdogLabel = (): string => `+${Math.round(TUNING.team.underdogBonus * 100)}% UNDERDOG`;
/** 0..1: Upvote's share of the combined score, for the bar. 0.5 when nobody has scored. */
export const upShare = (t: TeamTotals): number => (t.up + t.down <= 0 ? 0.5 : t.up / (t.up + t.down));

/** The winner of a finished day, or null on a tie or an empty day. */
export const winnerOf = (t: TeamTotals): Team | null => (t.up === t.down ? null : t.up > t.down ? 'up' : 'down');

/** "48,210" */
export const formatTotal = (n: number): string => Math.round(n).toLocaleString('en-US');

/** "⬇️ Team Downvote won Day 12": the line for the title screen and the post comment. */
export const resultLine = (dayNum: number, winner: Team | null, withEmoji = false): string =>
  winner ? `${withEmoji ? `${TEAM_INFO[winner].commentEmoji} ` : ''}${TEAM_INFO[winner].name} won Day ${dayNum}` : `Day ${dayNum} ended in a tie`;
