import { utcDay } from '../shared/day.ts';
import { DAILY_MODIFIERS, modifierById, modifierFor } from '../shared/daily.ts';
import type { DailyModifier } from '../shared/daily.ts';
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

  async load(): Promise<void> {
    try {
      const r = await api.daily();
      this.day = r.day;
      this.dayNumber = r.dayNumber;
      this.modifier = FORCED ?? modifierFor(r.day);
    } catch {
      // Offline or no post: keep the local day.
    }
  }

  /** "DAY 3  \u00b7  TODAY: TAIL FRENZY" */
  headline(): string {
    return `DAY ${this.dayNumber}  \u00b7  TODAY: ${this.modifier.name.toUpperCase()}`;
  }
}

export const MODIFIER_COUNT = DAILY_MODIFIERS.length;
