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
