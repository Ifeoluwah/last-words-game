import type { ThemeColor } from './theme.ts';

/** The two daily teams. Everyone who plays picks one for the day; round scores add to the team total. */
export type Team = 'up' | 'down';

export const TEAMS: readonly Team[] = ['up', 'down'];

export type TeamInfo = { name: string; short: string; emoji: string; color: ThemeColor };

export const TEAM_INFO: Record<Team, TeamInfo> = {
  up: { name: 'Team Upvote', short: 'UPVOTE', emoji: '\u2B06\uFE0F', color: 'upvote' },
  down: { name: 'Team Downvote', short: 'DOWNVOTE', emoji: '\u2B07\uFE0F', color: 'downvote' },
};

export const parseTeam = (v: unknown): Team | null => (v === 'up' || v === 'down' ? v : null);

export type TeamTotals = { up: number; down: number };

/** Players with no preference go to the team with fewer members; a tie goes to the team behind on score, then Upvote. */
export const smallerTeam = (members: TeamTotals, scores: TeamTotals): Team => {
  if (members.up !== members.down) return members.up < members.down ? 'up' : 'down';
  if (scores.up !== scores.down) return scores.up < scores.down ? 'up' : 'down';
  return 'up';
};

/** 0..1: Upvote's share of the combined score, for the bar. 0.5 when nobody has scored. */
export const upShare = (t: TeamTotals): number => (t.up + t.down <= 0 ? 0.5 : t.up / (t.up + t.down));

/** The winner of a finished day, or null on a tie or an empty day. */
export const winnerOf = (t: TeamTotals): Team | null => (t.up === t.down ? null : t.up > t.down ? 'up' : 'down');

/** "48,210" */
export const formatTotal = (n: number): string => Math.round(n).toLocaleString('en-US');

/** "⬇️ Team Downvote won Day 12": the line for the title screen and the post comment. */
export const resultLine = (dayNum: number, winner: Team | null): string =>
  winner ? `${TEAM_INFO[winner].emoji} ${TEAM_INFO[winner].name} won Day ${dayNum}` : `Day ${dayNum} ended in a tie`;
