import { utcDay } from '../shared/day.ts';
import { DAILY_MODIFIERS, modifierById, modifierFor } from '../shared/daily.ts';
import type { DailyModifier } from '../shared/daily.ts';
import { missionFor, missionLabel, missionMet } from '../shared/mission.ts';
import type { Mission, RoundStats } from '../shared/mission.ts';
import type { Board, RoundResponse } from '../shared/api.ts';
import { api } from './api.ts';

/** ?mod=lights-out tries any modifier, for testing. */
const FORCED = modifierById(new URLSearchParams(window.location.search).get('mod') ?? '');

/**
 * What today is. The rules come from the date, so the game works before (or without) the server answering;
 * the server only adds the day number and, later, the board, mission and ghosts.
 */
export class DailyState {
  day = utcDay();
  dayNumber = 1;
  modifier: DailyModifier = FORCED ?? modifierFor(this.day);
  mission: Mission = missionFor(this.day);
  /** Done today (the server's word, or finished in this session). */
  missionDone = false;
  board: Board | null = null;

  async load(): Promise<void> {
    try {
      const r = await api.daily();
      this.day = r.day;
      this.dayNumber = r.dayNumber;
      this.modifier = FORCED ?? modifierFor(r.day);
      this.mission = r.mission;
      this.missionDone = r.missionDone;
      this.board = r.board;
    } catch {
      // Offline or no post: keep the local day.
    }
  }

  /** Check a round's stats against today's mission. Returns true the first time it is met; the server is told so it is kept per user per day. */
  check(stats: RoundStats): boolean {
    if (this.missionDone || !missionMet(this.mission, stats)) return false;
    this.missionDone = true;
    void api.mission({ stats }).catch(() => undefined);
    return true;
  }

  /** Tell the server a round began, so it can time it. */
  roundStarted(): void {
    void api.roundStart().catch(() => undefined);
  }

  /** Send a finished round. The server works out the score and keeps your best of the day. */
  async submit(stats: RoundStats): Promise<RoundResponse | null> {
    try {
      const r = await api.round({ stats });
      this.board = r.board;
      return r;
    } catch {
      return null;
    }
  }

  label(stats: RoundStats): string {
    return this.missionDone ? `DONE: ${this.mission.text}` : missionLabel(this.mission, stats);
  }

  /** "DAY 3  \u00b7  TODAY: TAIL FRENZY" */
  headline(): string {
    return `DAY ${this.dayNumber}  \u00b7  TODAY: ${this.modifier.name.toUpperCase()}`;
  }
}

export const MODIFIER_COUNT = DAILY_MODIFIERS.length;
