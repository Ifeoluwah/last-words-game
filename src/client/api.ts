import type {
  ApiError,
  DailyResponse,
  LiveJoinResponse,
  MissionRequest,
  RoundRequest,
  RunsResponse,
  RoundResponse,
  MissionResponse,
  RulePickResponse,
} from '../shared/api.ts';
import type { DailyModId } from '../shared/daily.ts';
import type { SkinId } from '../shared/skins.ts';
import type { Team, TeamTotals } from '../shared/team.ts';
import { LIVE } from '../shared/live.ts';
import type { LiveEvent } from '../shared/live.ts';
import { isPrivateStatus } from '../shared/privateRoom.ts';
import type { PrivateMode } from '../shared/privateRoom.ts';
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
const isDaily = (v: unknown): v is DailyResponse => isRecord(v) && typeof v.day === 'string' && typeof v.modifier === 'string' && isRecord(v.mission) && isRecord(v.board);
const isMission = (v: unknown): v is MissionResponse => isRecord(v) && typeof v.done === 'boolean';
const isRound = (v: unknown): v is RoundResponse => isRecord(v) && typeof v.accepted === 'boolean' && isRecord(v.board);
const isRuns = (v: unknown): v is RunsResponse => isRecord(v) && Array.isArray(v.runs);
const isTeam = (v: unknown): v is { team: Team; teams: TeamTotals } => isRecord(v) && (v.team === 'up' || v.team === 'down') && isRecord(v.teams);
const isSkin = (v: unknown): v is { equipped: SkinId } => isRecord(v) && typeof v.equipped === 'string';
const isOk = (v: unknown): v is { ok: true } => isRecord(v) && v.ok === true;
const isRulePick = (v: unknown): v is RulePickResponse => isRecord(v) && typeof v.day === 'string' && typeof v.rule === 'string';
const isPosted = (v: unknown): v is { posted: true; bounty: boolean } => isRecord(v) && v.posted === true;
const isJoin = (v: unknown): v is LiveJoinResponse => isRecord(v) && Array.isArray(v.players) && typeof v.pid === 'number';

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
  chooseRule: (rule: DailyModId) => call('/api/rule', checked(isRulePick), 'POST', { rule }),
  ghostKill: (runId: string) => call('/api/ghost-kill', checked(isOk), 'POST', { runId }),
  ghostKillsSeen: () => call('/api/ghost-kills/seen', checked(isOk), 'POST', {}),
  tutorialDone: () => call('/api/tutorial/done', checked(isOk), 'POST', {}),
  postRun: () => call('/api/post-run', checked(isPosted), 'POST', {}),
  /** Live play. Every call has a short timeout: networking must never hold the game up. */
  liveJoin: () => call('/api/live/join', checked(isJoin), 'POST', {}, LIVE.timeoutMs),
  liveState: (room: number, p: number, d: string) => call('/api/live/state', checked(isOk), 'POST', { room, p, d }, LIVE.timeoutMs),
  liveEvent: (room: number, p: number, e: LiveEvent) => call('/api/live/event', (v) => v, 'POST', { room, p, e }, LIVE.timeoutMs),
  liveLeave: (room: number, p: number) => call('/api/live/leave', (v) => v, 'POST', { room, p }, LIVE.timeoutMs),
  /** Play with a friend: the room (see shared/privateRoom.ts). */
  friendCreate: () => call('/api/private/create', checked(isPrivateStatus), 'POST', {}, LIVE.timeoutMs),
  friendJoin: (code: string) => call('/api/private/join', checked(isPrivateStatus), 'POST', { code }, LIVE.timeoutMs),
  friendStatus: (code: string) => call('/api/private/status', checked(isPrivateStatus), 'POST', { code }, LIVE.timeoutMs),
  friendMode: (code: string, mode: PrivateMode) => call('/api/private/mode', checked(isPrivateStatus), 'POST', { code, mode }, LIVE.timeoutMs),
  friendStart: (code: string) => call('/api/private/start', checked(isPrivateStatus), 'POST', { code }, LIVE.timeoutMs),
  friendRematch: (code: string) => call('/api/private/rematch', checked(isPrivateStatus), 'POST', { code }, LIVE.timeoutMs),
  friendResult: (code: string, match: number, score: number) => call('/api/private/result', checked(isPrivateStatus), 'POST', { code, match, score }, LIVE.timeoutMs),
  friendLeave: (code: string) => call('/api/private/leave', (v) => v, 'POST', { code }, LIVE.timeoutMs),
  /** The live part of a friend match: the same calls as above, in the match's own room. */
  friendLiveJoin: (code: string) => call('/api/private/live/join', checked(isJoin), 'POST', { code }, LIVE.timeoutMs),
  friendLiveState: (code: string, room: number, p: number, d: string) => call('/api/private/live/state', checked(isOk), 'POST', { code, room, p, d }, LIVE.timeoutMs),
  friendLiveEvent: (code: string, room: number, p: number, e: LiveEvent) => call('/api/private/live/event', (v) => v, 'POST', { code, room, p, e }, LIVE.timeoutMs),
  friendLiveLeave: (code: string, room: number, p: number) => call('/api/private/live/leave', (v) => v, 'POST', { code, room, p }, LIVE.timeoutMs),
};

/** Where a live session talks to: the public rooms of the day, or one friend match. */
export type LiveLink = {
  join: () => Promise<LiveJoinResponse>;
  state: (room: number, p: number, d: string) => Promise<unknown>;
  event: (room: number, p: number, e: LiveEvent) => Promise<unknown>;
  leave: (room: number, p: number) => Promise<unknown>;
};

export const publicLink: LiveLink = { join: api.liveJoin, state: api.liveState, event: api.liveEvent, leave: api.liveLeave };

export const friendLink = (code: string): LiveLink => ({
  join: () => api.friendLiveJoin(code),
  state: (room, p, d) => api.friendLiveState(code, room, p, d),
  event: (room, p, e) => api.friendLiveEvent(code, room, p, e),
  leave: (room, p) => api.friendLiveLeave(code, room, p),
});
