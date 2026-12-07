import type { Team } from '../team.ts';
import type { GameEvent, Snake, World } from './types.ts';

/** A piece of a feed line. `team` is set when the piece should be drawn in that team's colour; `mark` when a team mark goes in front of it. */
export type FeedPart = { text: string; team: Team | null; mark: Team | null };

export type FeedLine = {
  text: string;
  parts: FeedPart[];
  /** Involves you or a real Redditor's ghost: always shown. Bot-only lines are rate-limited. */
  major: boolean;
  /** You did it (true), it was done to you (false), or neither. */
  you: boolean | null;
  /** The two sides were on different teams. */
  rivals: boolean;
};

const nameOf = (s: Snake | undefined): string => s?.name ?? 'someone';

/** You, or a ghost that carries a real username. */
const isMajor = (s: Snake | undefined): boolean => s !== undefined && (s.kind === 'player' || s.kind === 'ghost' || s.kind === 'live');

const build = (a: Snake | undefined, mid: string, b: Snake | undefined, tail: string): Pick<FeedLine, 'text' | 'parts' | 'rivals'> => {
  // Kills across teams are drawn in each side's colour; the rest stays plain.
  const rivals = a?.team !== undefined && b?.team !== undefined && a.team !== b.team;
  const parts: FeedPart[] = [
    { text: nameOf(a), team: rivals ? (a?.team ?? null) : null, mark: a?.team ?? null },
    { text: mid, team: null, mark: null },
    { text: nameOf(b), team: rivals ? (b?.team ?? null) : null, mark: b?.team ?? null },
    { text: tail, team: null, mark: null },
  ];
  return { text: parts.map((p) => p.text).join(''), parts, rivals };
};

/** One line of the kill feed for a game event, or null when the event is not worth a line. */
export const feedLine = (w: World, e: GameEvent): FeedLine | null => {
  if (e.kind === 'snip') {
    const biter = w.snakes.find((s) => s.id === e.snakeId);
    const victim = w.snakes.find((s) => s.id === e.victimId);
    const line = build(biter, ' snipped ', victim, "'s tail!");
    return { ...line, major: isMajor(biter) || isMajor(victim), you: biter?.kind === 'player' ? true : victim?.kind === 'player' ? false : null };
  }
  if (e.kind !== 'death') return null;
  const victim = w.snakes.find((s) => s.id === e.snakeId);
  const killer = e.killerId === null ? undefined : w.snakes.find((s) => s.id === e.killerId);
  // A live player was killed by something only their screen can see (a bot, or a ghost snake): their client sent its name.
  if (!killer && e.byName) {
    const parts: FeedPart[] = [{ text: e.byName, team: null, mark: null }, { text: ' ate ', team: null, mark: null }, { text: nameOf(victim), team: null, mark: victim?.team ?? null }];
    return { text: parts.map((p) => p.text).join(''), parts, major: isMajor(victim), you: victim?.kind === 'player' ? false : null, rivals: false };
  }
  // A snake that ran into the wall is only news when it is you or a real player's ghost.
  if (e.cause === 'wall' || !killer || killer === victim) {
    if (!isMajor(victim)) return null;
    const text = `${nameOf(victim)} hit the wall`;
    return { text, parts: [{ text, team: null, mark: victim?.team ?? null }], major: true, you: victim?.kind === 'player' ? false : null, rivals: false };
  }
  const line = build(killer, e.cause === 'slice' ? ' sliced ' : ' ate ', victim, '');
  return { ...line, major: isMajor(killer) || isMajor(victim), you: killer.kind === 'player' ? true : victim?.kind === 'player' ? false : null };
};
