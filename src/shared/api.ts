import type { DailyModId } from './daily.ts';
import type { Mission, RoundStats } from './mission.ts';
import type {
  Cause,
  EchoPoint,
  Grave,
  LevelConfig,
  ModifierId,
  Stats,
  VoteInput,
  VoteValue,
} from './types.ts';

export type ApiError = { status: 'error'; message: string; code: 'bad_request' | 'rate_limited' | 'forbidden' | 'not_found' | 'server' };

export type ReturnHookInfo = { text: string; score: number };

export type Me = {
  username: string;
  loggedIn: boolean;
  myGraveId?: string;
  myVotes: Record<string, VoteValue>;
  streak: number;
  hook?: ReturnHookInfo;
  /** True when the user has not yet posted their run comment today. */
  canComment: boolean;
};

export type InitResponse = {
  day: string;
  dayNumber: number;
  postId: string;
  level: LevelConfig;
  graves: Grave[];
  stats: Stats;
  yesterdayTopGrave?: Grave;
  modifier: ModifierId | null;
  gateOpen: boolean;
  me: Me;
};

/** Light payload for the inline in-feed preview. */
export type SplashResponse = {
  day: string;
  dayNumber: number;
  levelName: string;
  levelWidth: number;
  levelHeight: number;
  deaths: number;
  clears: number;
  yesterdayTopGrave?: Grave;
  modifier: ModifierId | null;
  /** Grave positions for the heatmap. */
  heat: [number, number][];
  hook?: ReturnHookInfo;
};

export type DeathRequest = { x: number; y: number; cause: Cause; text?: string; echo?: EchoPoint[] };
export type DeathResponse = {
  deaths: number;
  grave: Grave | null;
  /** Why the message was not saved (moderation, rate limit). The death still counts. */
  rejected?: string;
  streak: number;
};

export type ClearRequest = { deaths: number };
export type ClearResponse = { clears: number; nextDayNumber: number };

export type VoteRequest = { graveId: string; value: VoteInput };
export type VoteResponse = { graveId: string; score: number; myVote: VoteInput };

export type GateResponse = { deaths: number; gateOpen: boolean };

export type CommentRequest = { deaths: number };
export type CommentResponse = { posted: true };

export type VoteEvent = { type: 'vote'; graveId: string; score: number; dir: 1 | -1 };
export const voteChannel = (postId: string): string => `votes_${postId.replace(/[^a-zA-Z0-9_]/g, '_')}`;

export type RunMode = 'solo' | 'race';

/** A finished attempt, sent when a run ends. path is the base64 sample path from shared/run.ts. */
export type RunRequest = { mode: RunMode; ticks: number; finished: boolean; path: string };
export type RunResponse = { height: number; stored: boolean; rank?: number };

/** A recorded run that rivals race against. */
export type GhostRun = {
  id: string;
  username: string;
  height: number;
  ticks: number;
  finished: boolean;
  path: string;
  /** True when this is the player's own best run. */
  mine: boolean;
};
export type GhostsResponse = { ghosts: GhostRun[] };

/** Today's rules, from the date seed. Grows as the daily features land. */
export type DailyResponse = {
  day: string;
  dayNumber: number;
  modifier: DailyModId;
  mission: Mission;
  /** You already finished today's mission. */
  missionDone: boolean;
  board: Board;
};

export type MissionRequest = { stats: RoundStats };
export type MissionResponse = { done: boolean };

export type BoardEntry = { rank: number; username: string; score: number; mine: boolean };
/** Today's top scores. `me` is your best and your place, even if you are outside the top 10. */
export type Board = { top: BoardEntry[]; me: { rank: number; best: number } | null; players: number };

export type RoundRequest = { stats: RoundStats; /** The recorded path (base64), see shared/snake/replay.ts. */ path?: string };
export type RoundResponse = { accepted: boolean; score: number; board: Board; reason?: string };

/** A recorded run to replay as a ghost snake. */
export type DailyRun = { id: string; username: string; score: number; path: string };
/** champion is yesterday's #1: they wear the gold crown today. un is their recording, if one was kept. */
export type RunsResponse = { runs: DailyRun[]; champion: { username: string; run: DailyRun | null } | null };
