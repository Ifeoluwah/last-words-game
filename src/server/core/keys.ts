/** Every Redis key in one place. Per-day keys expire after TTL_SECONDS. */
export const TTL_SECONDS = 14 * 24 * 3600;
/** Lifetime player data (skins, career counters) is kept for 90 quiet days. */
export const TTL_USER_SECONDS = 90 * 24 * 3600;

export const K = {
  postForDay: (day: string) => `post:${day}`,
  dayForPost: (postId: string) => `postday:${postId}`,
  launchDay: 'config:launchDay',
  rate: (userId: string, action: string, minute: number) => `ratelimit:${userId}:${action}:${minute}`,
  streak: (userId: string) => `streak:${userId}`,
  commented: (day: string) => `commented:${day}`,
  board: (day: string) => `board:${day}`,
  names: (day: string) => `names:${day}`,
  roundStart: (userId: string) => `roundstart:${userId}`,
  runs: (day: string) => `runs:${day}`,
  teamOf: (day: string, userId: string) => `teamof:${day}:${userId}`,
  teamScore: (day: string) => `teamscore:${day}`,
  career: (userId: string) => `career:${userId}`,
  /** Set once the first-run tutorial is finished or skipped. */
  tutorial: (userId: string) => `tutorial:${userId}`,
  skins: (userId: string) => `skins:${userId}`,
  skinEq: (userId: string) => `skin:${userId}`,
  ghostKills: (userId: string) => `ghostkills:${userId}`,
  /** Redditors each runner's ghost killed on a day (a hash, runner id -> count): the recap's top ghost hunter. */
  hunts: (day: string) => `hunts:${day}`,
  bounty: (day: string) => `bounty:${day}`,
  best: (day: string) => `best:${day}`,
  /** Most kills in one round today, per user (a hash). */
  kills: (day: string) => `kills:${day}`,
  liveRoom: (day: string, room: number) => `live:${day}:${room}`,
  liveEmote: (userId: string) => `liveemote:${userId}`,
  mission: (day: string) => `mission:${day}`,
  /** The rule yesterday's champion chose for this day (JSON {id, by}); absent means the usual rule from the date. */
  ruleChoice: (day: string) => `rule:${day}`,
  /** A friend room (JSON), by its 4-letter code. Short-lived: see PRIVATE.lobbySeconds. */
  privateRoom: (code: string) => `private:${code}`,
  /** Final scores of one friend match, by slot (a hash). */
  privateResult: (code: string, match: number) => `privateres:${code}:${match}`,
  /** Friend matches running now: code -> when it ends (ms). Counts toward the realtime budget. */
  privateActive: 'private:active',
} as const;
