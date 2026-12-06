/** Every Redis key in one place. Per-day keys expire after TTL_SECONDS. */
export const TTL_SECONDS = 14 * 24 * 3600;
/** Lifetime player data (skins, career counters) is kept for 90 quiet days. */
export const TTL_USER_SECONDS = 90 * 24 * 3600;
export const GRAVE_CAP = 2000;
export const TOP_GRAVES = 200;

export const K = {
  grave: (day: string, id: string) => `grave:${day}:${id}`,
  graves: (day: string) => `graves:${day}`,
  userGrave: (day: string) => `usergrave:${day}`,
  votes: (id: string) => `votes:${id}`,
  stats: (day: string) => `stats:${day}`,
  postForDay: (day: string) => `post:${day}`,
  dayForPost: (postId: string) => `postday:${postId}`,
  launchDay: 'config:launchDay',
  rate: (userId: string, action: string, minute: number) => `ratelimit:${userId}:${action}:${minute}`,
  lastGrave: (userId: string) => `lastgrave:${userId}`,
  streak: (userId: string) => `streak:${userId}`,
  commented: (day: string) => `commented:${day}`,
  ghost: (day: string, id: string) => `ghost:${day}:${id}`,
  ghosts: (day: string) => `ghosts:${day}`,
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
  bounty: (day: string) => `bounty:${day}`,
  best: (day: string) => `best:${day}`,
  /** Most kills in one round today, per user (a hash). */
  kills: (day: string) => `kills:${day}`,
  liveRoom: (day: string, room: number) => `live:${day}:${room}`,
  liveEmote: (userId: string) => `liveemote:${userId}`,
  mission: (day: string) => `mission:${day}`,
  userGhost: (day: string) => `userghost:${day}`,
} as const;
