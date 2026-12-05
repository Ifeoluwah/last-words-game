import type { GameEvent, Snake, World } from './types.ts';

export type FeedLine = {
  text: string;
  /** Involves you or a real Redditor's ghost: always shown. Bot-only lines are rate-limited. */
  major: boolean;
  /** You did it (true), it was done to you (false), or neither. */
  you: boolean | null;
};

const nameOf = (s: Snake | undefined): string => s?.name ?? 'someone';

/** One line of the kill feed for a game event, or null when the event is not worth a line. */
export const feedLine = (w: World, e: GameEvent): FeedLine | null => {
  if (e.kind === 'snip') {
    const biter = w.snakes.find((s) => s.id === e.snakeId);
    const victim = w.snakes.find((s) => s.id === e.victimId);
    return {
      text: `${nameOf(biter)} snipped ${nameOf(victim)}'s tail!`,
      major: isMajor(biter) || isMajor(victim),
      you: biter?.kind === 'player' ? true : victim?.kind === 'player' ? false : null,
    };
  }
  if (e.kind !== 'death') return null;
  const victim = w.snakes.find((s) => s.id === e.snakeId);
  const killer = e.killerId === null ? undefined : w.snakes.find((s) => s.id === e.killerId);
  // A snake that ran into the wall is only news when it is you or a real player's ghost.
  if (e.cause === 'wall' || !killer || killer === victim) {
    if (!isMajor(victim)) return null;
    return { text: `${nameOf(victim)} hit the wall`, major: true, you: victim?.kind === 'player' ? false : null };
  }
  return {
    text: `${nameOf(killer)} ate ${nameOf(victim)}`,
    major: isMajor(killer) || isMajor(victim),
    you: killer.kind === 'player' ? true : victim?.kind === 'player' ? false : null,
  };
};

/** You, or a ghost that carries a real username. */
const isMajor = (s: Snake | undefined): boolean => s !== undefined && (s.kind === 'player' || s.kind === 'ghost' || s.kind === 'live');
