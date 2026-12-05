export const VOTE_WEIGHT_SEC = 3600;

/** Sorted-set score: fresh deaths and well-voted classics both surface. */
export const rankScore = (createdAtMs: number, net: number): number =>
  Math.floor(createdAtMs / 1000) + net * VOTE_WEIGHT_SEC;

/** Net score -> alpha in [0.25, 1]. */
export const alphaForScore = (net: number): number => {
  const a = 0.625 + net * 0.075;
  return Math.min(1, Math.max(0.25, a));
};

export const GLOW_AT = 3;
export const hasGlow = (net: number): boolean => net >= GLOW_AT;

export type Badge = 'guardian' | 'liar' | null;
export const badgeFor = (net: number): Badge => (net >= 10 ? 'guardian' : net <= -5 ? 'liar' : null);

/** What a vote becomes: repeating the same vote, or sending 0, clears it. */
export const nextVote = (prev: -1 | 0 | 1, requested: -1 | 0 | 1): -1 | 0 | 1 =>
  requested === 0 || requested === prev ? 0 : requested;
