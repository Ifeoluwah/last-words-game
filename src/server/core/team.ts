import { addDays } from '../../shared/day.ts';
import { smallerTeam, winnerOf } from '../../shared/team.ts';
import type { Team, TeamTotals } from '../../shared/team.ts';
import { parseTeam } from '../../shared/team.ts';
import { K, TTL_SECONDS } from './keys.ts';
import type { Store } from './storeTypes.ts';

const totalsOf = (h: Record<string, string>): TeamTotals => ({ up: Math.max(0, Number(h.up) || 0), down: Math.max(0, Number(h.down) || 0) });

/** The day's score for each team. */
export const getTotals = async (store: Store, day: string): Promise<TeamTotals> => totalsOf(await store.hGetAll(K.teamScore(day)));

export const getTeam = async (store: Store, day: string, userId: string | undefined): Promise<Team | null> =>
  userId ? parseTeam(await store.get(K.teamOf(day, userId))) : null;

/**
 * Lock in a team for the day. The choice is claimed with set-if-absent, so it cannot change once made.
 * No preference (or a bad one) goes to the team with fewer members.
 */
export const pickTeam = async (store: Store, day: string, userId: string, requested: Team | null): Promise<Team> => {
  const existing = await getTeam(store, day, userId);
  if (existing) return existing;
  const count = await store.hGetAll(K.teamCount(day));
  const members: TeamTotals = { up: Number(count.up) || 0, down: Number(count.down) || 0 };
  const team = requested ?? smallerTeam(members, await getTotals(store, day));
  const claimed = await store.setNX(K.teamOf(day, userId), team, TTL_SECONDS);
  if (!claimed) return (await getTeam(store, day, userId)) ?? team;
  await store.hIncrBy(K.teamCount(day), team, 1);
  await store.expire(K.teamCount(day), TTL_SECONDS);
  return team;
};

/** A validated round score goes to your team's total for the day. */
export const addTeamScore = async (store: Store, day: string, team: Team, score: number): Promise<void> => {
  await store.hIncrBy(K.teamScore(day), team, Math.max(0, Math.round(score)));
  await store.expire(K.teamScore(day), TTL_SECONDS);
};

export type DayResult = { winner: Team | null; totals: TeamTotals };

/** How yesterday ended, or null if nobody scored. */
export const yesterdayResult = async (store: Store, day: string): Promise<DayResult | null> => {
  const totals = await getTotals(store, addDays(day, -1));
  return totals.up + totals.down > 0 ? { winner: winnerOf(totals), totals } : null;
};

/** Was this user on yesterday's winning team? They wear a small badge today. */
export const wasWinner = async (store: Store, day: string, userId: string | undefined, result?: DayResult | null): Promise<boolean> => {
  if (!userId) return false;
  const r = result === undefined ? await yesterdayResult(store, day) : result;
  if (!r?.winner) return false;
  return (await getTeam(store, addDays(day, -1), userId)) === r.winner;
};
