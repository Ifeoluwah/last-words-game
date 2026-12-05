import { utcDay } from '../shared/day.ts';
import { DAILY_MODIFIERS, modifierById, modifierFor } from '../shared/daily.ts';
import type { DailyModifier } from '../shared/daily.ts';
import { missionFor, missionLabel, missionMet } from '../shared/mission.ts';
import type { Mission, RoundStats } from '../shared/mission.ts';
import type { Board, RoundResponse } from '../shared/api.ts';
import { decodePath } from '../shared/snake/replay.ts';
import type { GhostSpec } from '../shared/snake/world.ts';
import { api } from './api.ts';
import { playerName } from './playerName.ts';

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
  /** Other players' recorded runs, replayed as ghost snakes. */
  ghosts: GhostSpec[] = [];
  /** Yesterday's #1 (username only): their ghost, and anyone by that name, wears the gold crown. */
  champion: string | null = null;

  async load(): Promise<void> {
    try {
      const r = await api.daily();
      this.day = r.day;
      this.dayNumber = r.dayNumber;
      this.modifier = FORCED ?? modifierFor(r.day);
      this.mission = r.mission;
      this.missionDone = r.missionDone;
      this.board = r.board;
      await this.refreshGhosts();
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

  /** Fetch a fresh handful of the day's best runs. Fails quietly: the arena then just has more bots. */
  async refreshGhosts(): Promise<void> {
    try {
      const { runs, champion } = await api.runs();
      this.champion = champion?.username ?? null;
      const out: GhostSpec[] = [];
      const add = (username: string, raw: string): void => {
        const path = decodePath(raw);
        if (path && !out.some((g) => g.username === username)) out.push({ username, path });
      };
      // Yesterday's champion goes first so they always make the cut (unless that is you: you wear the crown yourself).
      if (champion?.run && champion.username !== playerName()) add(champion.username, champion.run.path);
      for (const r of runs) add(r.username, r.path);      this.ghosts = out;
    } catch {
      // Keep what we had.
    }
  }

  /** Tell the server a round began, so it can time it. */
  roundStarted(): void {
    void api.roundStart().catch(() => undefined);
  }

  /** Send a finished round. The server works out the score and keeps your best of the day. */
  async submit(stats: RoundStats, path: string): Promise<RoundResponse | null> {
    try {
      const r = await api.round({ stats, path });
      this.board = r.board;
      void this.refreshGhosts();
      return r;
    } catch {
      return null;
    }
  }

  label(stats: RoundStats): string {
    return this.missionDone ? `DONE: ${this.mission.text}` : missionLabel(this.mission, stats);
  }

  /** "TURBO DAY  \u00b7  +30% SPEED", for the banner at the start of a round. */
  bannerText(): string {
    return `${this.modifier.name.toUpperCase()}  \u00b7  ${this.modifier.effect}`;
  }

  /** "DAY 3  \u00b7  TAIL FRENZY": the name only, no explanation. */
  headline(): string {
    return `DAY ${this.dayNumber}  \u00b7  ${this.modifier.name.toUpperCase()}`;
  }
}

export const MODIFIER_COUNT = DAILY_MODIFIERS.length;
