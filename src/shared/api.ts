import type { DailyModId } from './daily.ts';
import type { LivePlayer } from './live.ts';
import type { Mission, RoundStats } from './mission.ts';
import type { SkinId, Career } from './skins.ts';
import type { GameMode } from './mode.ts';
import type { Team, TeamTotals } from './team.ts';
export type ApiError = { status: 'error'; message: string; code: 'bad_request' | 'rate_limited' | 'forbidden' | 'not_found' | 'server' };

/** Today's rules, from the date seed. Grows as the daily features land. */
export type DailyResponse = {
  day: string;
  dayNumber: number;
  modifier: DailyModId;
  mission: Mission;
  /** You already finished today's mission. */
  missionDone: boolean;
  board: Board;
  /** Your team today, once chosen (or assigned). */
  team: Team | null;
  teams: TeamTotals;
  /** How yesterday ended, for the title screen. */
  yesterday: { winner: Team | null; up: number; down: number; dayNumber: number } | null;
  /** You were on yesterday's winning team. */
  winnerBadge: boolean;
  /** Days in a row you have played. */
  streak: number;
  /** Redditors your ghost has killed since you last looked. */
  ghostKills: number;
  skins: { unlocked: SkinId[]; equipped: SkinId; career: Career };
  /** You have finished or skipped the first-run tutorial (or already played a round). */
  tutorialDone: boolean;
  /** Rounds you have finished, ever (for the silent new-player ease; never shown). */
  roundsPlayed: number;
  /** You have already posted your run today. */
  posted: boolean;
  /** Who chose today's rule (yesterday's champion), or null for the usual rule. */
  ruleBy: string | null;
  /** You are yesterday's champion and may pick tomorrow's rule from these three (null otherwise, or once picked). */
  pickRule: DailyModId[] | null;
};

export type RulePickResponse = { day: string; rule: DailyModId };

export type MissionRequest = { stats: RoundStats };
export type MissionResponse = { done: boolean; newSkins: SkinId[] };

export type BoardEntry = { rank: number; username: string; score: number; mine: boolean };
/** Today's top scores. `me` is your best and your place, even if you are outside the top 10. */
export type Board = { top: BoardEntry[]; me: { rank: number; best: number; /** Most kills in one round today. */ kills: number } | null; players: number };

export type RoundRequest = { stats: RoundStats; /** Which mode this round was played in. */ mode: GameMode; /** You finished #1 in a full round. */ won?: boolean; /** The recorded path (base64), see shared/snake/replay.ts. */ path?: string };
/** `score` is final (underdog bonus included). `teamAdded` is what the round put on your team's bar: 0 in Solo Rush. */
export type RoundResponse = { accepted: boolean; score: number; board: Board; teams: TeamTotals; newSkins: SkinId[]; reason?: string; mode: GameMode; teamAdded: number; underdog: boolean };

/** A recorded run to replay as a ghost snake. */
export type DailyRun = {
  id: string;
  username: string;
  score: number;
  path: string;
  team?: Team;
  skin?: SkinId;
  /** Was on yesterday's winning team. */
  winner?: boolean;
  /** Posted their run today: killing this ghost pays double. */
  bounty?: boolean;
};
/** champion is yesterday's #1: they wear the gold crown today. un is their recording, if one was kept. */
export type RunsResponse = { runs: DailyRun[]; champion: { username: string; run: DailyRun | null } | null };

export type GhostKillResponse = { ok: true };

/** Where to play live. oom: null means every room is full: just play with bots and ghosts. */
export type LiveJoinResponse = { room: number | null; pid: number; channel: string; players: LivePlayer[] };
