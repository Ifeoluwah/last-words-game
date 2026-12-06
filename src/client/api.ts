import type {
  ApiError,
  ClearRequest,
  ClearResponse,
  CommentRequest,
  CommentResponse,
  DeathRequest,
  DeathResponse,
  DailyResponse,
  GateResponse,
  LiveJoinResponse,
  TagsResponse,
  MissionRequest,
  RoundRequest,
  RunsResponse,
  RoundResponse,
  MissionResponse,
  GhostsResponse,
  InitResponse,
  RunRequest,
  RunResponse,
  SplashResponse,
  VoteRequest,
  VoteResponse,
} from '../shared/api.ts';
import type { SkinId } from '../shared/skins.ts';
import type { Team, TeamTotals } from '../shared/team.ts';
import { LIVE } from '../shared/live.ts';
import type { LiveEvent } from '../shared/live.ts';
import { isRecord } from '../shared/validate.ts';

/** Thrown for non-2xx responses; `message` is safe to show to the player. */
export class ApiFailure extends Error {
  readonly code: ApiError['code'];
  constructor(message: string, code: ApiError['code']) {
    super(message);
    this.code = code;
  }
}

const codes: readonly ApiError['code'][] = ['bad_request', 'rate_limited', 'forbidden', 'not_found', 'server'];

const toFailure = (body: unknown, status: number): ApiFailure => {
  if (isRecord(body) && typeof body.message === 'string') {
    const code = codes.find((c) => c === body.code) ?? 'server';
    return new ApiFailure(body.message, code);
  }
  return new ApiFailure(`Request failed (${status}).`, 'server');
};

/** The single place the client talks to the server. `parse` validates the response shape. */
const call = async <T>(
  path: string,
  parse: (v: unknown) => T,
  method: 'GET' | 'POST' = 'GET',
  body?: unknown,
  timeoutMs?: number,
): Promise<T> => {
  let res: Response;
  try {
    res = await fetch(path, {
      ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
      method,
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiFailure('Network hiccup. Try again.', 'server');
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) throw toFailure(json, res.status);
  return parse(json);
};

// The server is ours and typed from the same shared module, so a light shape check is enough.
const asRecord = (v: unknown): Record<string, unknown> => {
  if (!isRecord(v)) throw new ApiFailure('Bad response.', 'server');
  return v;
};
const isInit = (v: unknown): v is InitResponse => isRecord(v) && isRecord(v.level) && Array.isArray(v.graves) && isRecord(v.me);
const isSplash = (v: unknown): v is SplashResponse => isRecord(v) && typeof v.levelName === 'string' && Array.isArray(v.heat);
const isDeath = (v: unknown): v is DeathResponse => isRecord(v) && typeof v.deaths === 'number';
const isClear = (v: unknown): v is ClearResponse => isRecord(v) && typeof v.clears === 'number';
const isVote = (v: unknown): v is VoteResponse => isRecord(v) && typeof v.score === 'number';
const isGate = (v: unknown): v is GateResponse => isRecord(v) && typeof v.deaths === 'number';
const isRun = (v: unknown): v is RunResponse => isRecord(v) && typeof v.height === 'number';
const isGhosts = (v: unknown): v is GhostsResponse => isRecord(v) && Array.isArray(v.ghosts);
const isDaily = (v: unknown): v is DailyResponse => isRecord(v) && typeof v.day === 'string' && typeof v.modifier === 'string' && isRecord(v.mission) && isRecord(v.board);
const isMission = (v: unknown): v is MissionResponse => isRecord(v) && typeof v.done === 'boolean';
const isRound = (v: unknown): v is RoundResponse => isRecord(v) && typeof v.accepted === 'boolean' && isRecord(v.board);
const isRuns = (v: unknown): v is RunsResponse => isRecord(v) && Array.isArray(v.runs);
const isTeam = (v: unknown): v is { team: Team; teams: TeamTotals } => isRecord(v) && (v.team === 'up' || v.team === 'down') && isRecord(v.teams);
const isSkin = (v: unknown): v is { equipped: SkinId } => isRecord(v) && typeof v.equipped === 'string';
const isOk = (v: unknown): v is { ok: true } => isRecord(v) && v.ok === true;
const isPosted = (v: unknown): v is { posted: true; bounty: boolean } => isRecord(v) && v.posted === true;
const isTags = (v: unknown): v is TagsResponse => isRecord(v) && Array.isArray(v.tags) && isRecord(v.votes);
const isDied = (v: unknown): v is DeathResponse => isRecord(v) && typeof v.deaths === 'number';
const isJoin = (v: unknown): v is LiveJoinResponse => isRecord(v) && Array.isArray(v.players) && typeof v.pid === 'number';
const isComment = (v: unknown): v is CommentResponse => isRecord(v) && v.posted === true;

const checked =
  <T>(guard: (v: unknown) => v is T) =>
  (v: unknown): T => {
    asRecord(v);
    if (!guard(v)) throw new ApiFailure('Bad response.', 'server');
    return v;
  };

export const api = {
  daily: () => call('/api/daily', checked(isDaily)),
  mission: (b: MissionRequest) => call('/api/mission', checked(isMission), 'POST', b),
  roundStart: () => call('/api/round-start', (v) => v, 'POST', {}),
  round: (b: RoundRequest) => call('/api/round', checked(isRound), 'POST', b),
  runs: () => call('/api/runs', checked(isRuns)),
  team: (team: Team | null) => call('/api/team', checked(isTeam), 'POST', team ? { team } : {}),
  skin: (skin: SkinId) => call('/api/skin', checked(isSkin), 'POST', { skin }),
  ghostKill: (runId: string) => call('/api/ghost-kill', checked(isOk), 'POST', { runId }),
  ghostKillsSeen: () => call('/api/ghost-kills/seen', checked(isOk), 'POST', {}),
  tutorialDone: () => call('/api/tutorial/done', checked(isOk), 'POST', {}),
  postRun: () => call('/api/post-run', checked(isPosted), 'POST', {}),
  lastWords: (b: { x: number; y: number; text: string }) => call('/api/last-words', checked(isDied), 'POST', { ...b, cause: 'other' }),
  tags: () => call('/api/tags', checked(isTags)),
  tagVote: (graveId: string, value: 1 | -1 | 0) => call('/api/tag-vote', checked(isVote), 'POST', { graveId, value }),
  /** Live play. Every call has a short timeout: networking must never hold the game up. */
  liveJoin: () => call('/api/live/join', checked(isJoin), 'POST', {}, LIVE.timeoutMs),
  liveState: (room: number, p: number, d: string) => call('/api/live/state', checked(isOk), 'POST', { room, p, d }, LIVE.timeoutMs),
  liveEvent: (room: number, p: number, e: LiveEvent) => call('/api/live/event', (v) => v, 'POST', { room, p, e }, LIVE.timeoutMs),
  liveLeave: (room: number, p: number) => call('/api/live/leave', (v) => v, 'POST', { room, p }, LIVE.timeoutMs),
  init: () => call('/api/init', checked(isInit)),
  splash: () => call('/api/splash', checked(isSplash)),
  gate: () => call('/api/gate', checked(isGate)),
  death: (b: DeathRequest) => call('/api/death', checked(isDeath), 'POST', b),
  clear: (b: ClearRequest) => call('/api/clear', checked(isClear), 'POST', b),
  vote: (b: VoteRequest) => call('/api/vote', checked(isVote), 'POST', b),
  run: (b: RunRequest) => call('/api/run', checked(isRun), 'POST', b),
  ghosts: () => call('/api/ghosts', checked(isGhosts)),
  comment: (b: CommentRequest) => call('/api/comment', checked(isComment), 'POST', b),
};
