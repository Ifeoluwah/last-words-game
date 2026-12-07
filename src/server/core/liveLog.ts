import { LIVE } from '../../shared/live.ts';

/**
 * Diagnostics for live play on Reddit: what `devvit logs` shows. Joins are logged one by one; relayed messages are
 * counted per channel and logged as one line at most every LIVE.logEverySeconds, so the log stays readable. Counts live
 * in this server instance's memory, so they are a sample, not an exact total. No user ids or names are logged.
 */
type Tally = { sent: number; failed: number; kinds: Record<string, number>; since: number };

const tallies = new Map<string, Tally>();

export const logJoin = (channel: string, pid: number, others: number): void => {
  console.log(`live join ${channel} slot ${pid}, ${others} other${others === 1 ? '' : 's'} already in the room`);
};

export const logFull = (day: string): void => {
  console.log(`live join refused on ${day}: every room is full (cap ${LIVE.roomSize * LIVE.maxRooms}), playing with ghosts and bots`);
};

/** Count one relayed message; returns the line it logged, if it logged one. */
export const noteRelay = (channel: string, kind: string, ok: boolean, now: number = Date.now()): string | null => {
  const t = tallies.get(channel) ?? { sent: 0, failed: 0, kinds: {}, since: now };
  tallies.set(channel, t);
  if (ok) t.sent += 1;
  else t.failed += 1;
  t.kinds[kind] = (t.kinds[kind] ?? 0) + 1;
  const secs = (now - t.since) / 1000;
  if (secs < LIVE.logEverySeconds) return null;
  const kinds = Object.entries(t.kinds)
    .map(([k, n]) => `${k}:${n}`)
    .join(' ');
  const line = `live relay ${channel}: ${t.sent} sent, ${t.failed} failed in ${secs.toFixed(1)} s (${(t.sent / secs).toFixed(1)}/s) [${kinds}]`;
  console.log(line);
  tallies.delete(channel);
  return line;
};
