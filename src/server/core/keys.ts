/** Every Redis key in one place. Per-day keys expire after TTL_SECONDS. */
export const TTL_SECONDS = 14 * 24 * 3600;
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
  mission: (day: string) => `mission:${day}`,
  userGhost: (day: string) => `userghost:${day}`,
} as const;
