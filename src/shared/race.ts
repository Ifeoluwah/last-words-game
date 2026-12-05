import { compareRuns } from './run.ts';
import type { RunResult } from './run.ts';
import { DT } from './sim/types.ts';

export type Rival = { username: string; result: RunResult; mine: boolean };

export type StandingRow = { name: string; you: boolean; result: RunResult };

export type Standing = {
  /** 1-based finishing place among you and the rivals. */
  place: number;
  /** You plus the rivals. */
  total: number;
  /** Rivals you beat. */
  beat: number;
  rivals: number;
  /** Everyone, best first, with you in your place. */
  rows: StandingRow[];
};

export const standing = (me: RunResult, rivals: readonly Rival[]): Standing => {
  const rows: StandingRow[] = [
    { name: 'You', you: true, result: me },
    ...rivals.map((r) => ({ name: r.mine ? 'You (best)' : r.username, you: false, result: r.result })),
  ].sort((a, b) => compareRuns(b.result, a.result) || (a.you ? -1 : 1));
  const place = rows.findIndex((r) => r.you) + 1;
  const beat = rivals.filter((r) => compareRuns(me, r.result) > 0).length;
  return { place, total: rows.length, beat, rivals: rivals.length, rows };
};

export const ordinal = (n: number): string => {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10 > 3 ? 0 : n % 10] ?? 'th'}`;
};

/** Ticks to m:ss. */
export const formatTime = (ticks: number): string => {
  const s = Math.round(ticks * DT);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The line players copy and share. 🟩 = a ghost you beat, 🟥 = one that beat you. */
export const shareText = (dayNumber: number, me: RunResult, st: Standing): string => {
  const squares = st.rows
    .filter((r) => !r.you)
    .map((r) => (compareRuns(me, r.result) > 0 ? '🟩' : '🟥'))
    .join('');
  const headline = me.finished ? `🏁 Escaped in ${formatTime(me.ticks)}` : `💀 Swallowed by the fog after ${formatTime(me.ticks)}`;
  const lines = [
    `LAST WORDS · RACE · Day ${dayNumber}`,
    `${headline} · ▲ ${me.height}m`,
    st.rivals === 0 ? 'No ghosts yet, so I took first place.' : `${ordinal(st.place)} of ${st.total} · beat ${st.beat}/${st.rivals} ghosts`,
  ];
  if (squares) lines.push(squares);
  return lines.join('\n');
};
