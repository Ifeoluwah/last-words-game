import type { PrivateMode, PrivatePlayer, PrivateStatus } from '../shared/privateRoom.ts';

/** A friend match about to start (or running): everything the arena needs to know about it. */
export type FriendMatch = {
  code: string;
  /** 1: you made the room (you start rematches); 2: you joined it. */
  you: 1 | 2;
  mode: PrivateMode;
  /** The match number on the server; results and rematches are keyed by it. */
  match: number;
  me: PrivatePlayer;
  friend: PrivatePlayer;
};

/** The match a room status describes, if both players are in it. */
export const matchOf = (s: PrivateStatus): FriendMatch | null => {
  if (!s.guest) return null;
  const [me, friend] = s.you === 1 ? [s.host, s.guest] : [s.guest, s.host];
  return { code: s.code, you: s.you, mode: s.mode, match: s.match, me, friend };
};

export const modeLabel = (m: PrivateMode): string => (m === 'coop' ? 'Co-op' : 'Rivalry');
