/** Writes that can be applied together in one transaction. Only commands Devvit Redis supports. */
export type WriteOp =
  | { op: 'set'; key: string; value: string }
  | { op: 'del'; keys: string[] }
  | { op: 'hSet'; key: string; fields: Record<string, string> }
  | { op: 'hDel'; key: string; fields: string[] }
  | { op: 'hIncrBy'; key: string; field: string; by: number }
  | { op: 'zAdd'; key: string; member: string; score: number }
  | { op: 'zRem'; key: string; members: string[] }
  | { op: 'expire'; key: string; seconds: number };

export type ZEntry = { member: string; score: number };

/** The only Redis surface the server logic may use. Backed by Devvit Redis or an in-memory fake in tests. */
export type Store = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, expireSeconds?: number): Promise<void>;
  /** Set only if the key does not exist. Returns true when written. */
  setNX(key: string, value: string, expireSeconds?: number): Promise<boolean>;
  del(...keys: string[]): Promise<void>;
  incrBy(key: string, by: number): Promise<number>;
  expire(key: string, seconds: number): Promise<void>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hSet(key: string, fields: Record<string, string>): Promise<void>;
  hIncrBy(key: string, field: string, by: number): Promise<number>;
  zScore(key: string, member: string): Promise<number | undefined>;
  /** Set a member's score (adds it if absent). */
  zAdd(key: string, member: string, score: number): Promise<void>;
  zRem(key: string, members: string[]): Promise<void>;
  zCard(key: string): Promise<number>;
  /** Position counting from the LOWEST score (0 is lowest), or undefined if absent. */
  zRank(key: string, member: string): Promise<number | undefined>;
  /** Highest scores first. */
  zTop(key: string, count: number): Promise<ZEntry[]>;
  /** Lowest scores first. */
  zBottom(key: string, count: number): Promise<ZEntry[]>;
  /** Apply writes in one transaction, watching `watch` keys. */
  atomic(watch: string[], ops: WriteOp[]): Promise<void>;
};
