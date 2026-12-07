import { utcDay } from '../shared/day.ts';
import { modifierById, modifierFor } from '../shared/daily.ts';
import type { DailyModId, DailyModifier } from '../shared/daily.ts';
import { missionFor, missionLabel, missionMet } from '../shared/mission.ts';
import type { GameMode } from '../shared/mode.ts';
import type { Mission, RoundStats } from '../shared/mission.ts';
import type { Board, DailyResponse, DailyRun, RoundResponse } from '../shared/api.ts';
import type { Career, SkinId } from '../shared/skins.ts';
import { decodePath } from '../shared/snake/replay.ts';
import type { GhostSpec } from '../shared/snake/world.ts';
import type { Team, TeamTotals } from '../shared/team.ts';
import { api } from './api.ts';
import { rememberTutorialLocally, tutorialSeenLocally } from './tutorialFlag.ts';
import { playerName } from './playerName.ts';

/** ?mod=lights-out tries any modifier, for testing. */
const FORCED = modifierById(new URLSearchParams(window.location.search).get('mod') ?? '');

const NO_CAREER: Career = { kills: 0, snips: 0, missions: 0, wins: 0, streak: 0 };

/**
 * What today is, and what the server knows about you. The rules come from the date, so the game works before (or
 * without) the server answering; everything else just stays empty until it does.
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
  team: Team | null = null;
  teams: TeamTotals = { up: 0, down: 0 };
  yesterday: DailyResponse['yesterday'] = null;
  winnerBadge = false;
  streak = 0;
  /** Unseen ghost kills from the server; moved to ghostKillsShown once the title screen has shown them. */
  ghostKills = 0;
  ghostKillsShown = 0;
  unlocked: SkinId[] = ['default'];
  equipped: SkinId = 'default';
  career: Career = NO_CAREER;
  posted = false;
  /** Yesterday's champion who chose today's rule, or null for the usual rule. */
  ruleBy: string | null = null;
  /** You are yesterday's champion: the three rules you may pick for tomorrow (null otherwise). */
  pickRule: DailyModId[] | null = null;
  /** Finished or skipped the first-run tutorial (the server's word). */
  tutorialDone = false;
  /** Rounds finished, ever (the server's count, plus any accepted since loading): drives the silent new-player ease. */
  roundsPlayed = 0;
  /** The server has answered (or failed): until then we cannot tell a new player from a returning one. */
  loaded = false;
  /** Skins earned since the results screen last announced one. */
  pendingSkins: SkinId[] = [];
  /** Earned skins you have not yet looked at in the picker (this visit only): they put a dot on the ?? button. */
  unseenSkins: SkinId[] = [];

  async load(): Promise<void> {
    try {
      const r = await api.daily();
      this.day = r.day;
      this.dayNumber = r.dayNumber;
      // Today's rule as the server has it: yesterday's champion may have chosen it.
      this.modifier = FORCED ?? modifierById(r.modifier) ?? modifierFor(r.day);
      this.ruleBy = r.ruleBy ?? null;
      this.pickRule = Array.isArray(r.pickRule) ? r.pickRule : null;
      this.mission = r.mission;
      this.missionDone = r.missionDone;
      this.board = r.board;
      this.team = r.team;
      this.teams = r.teams;
      this.yesterday = r.yesterday;
      this.winnerBadge = r.winnerBadge;
      this.streak = r.streak;
      this.ghostKills = r.ghostKills;
      this.unlocked = r.skins.unlocked;
      this.equipped = r.skins.equipped;
      this.career = r.skins.career;
      this.posted = r.posted;
      this.tutorialDone = r.tutorialDone;
      this.roundsPlayed = r.roundsPlayed;
      await this.refreshGhosts();
    } catch {
      // Offline or no post: keep the local day.
    } finally {
      this.loaded = true;
    }
  }

  /** Check a round's stats against today's mission. Returns true the first time it is met; the server is told so it is kept per user per day. */
  check(stats: RoundStats): boolean {
    if (this.missionDone || !missionMet(this.mission, stats)) return false;
    this.missionDone = true;
    void api
      .mission({ stats })
      .then((r) => {
        this.addNewSkins(r.newSkins);
      })
      .catch(() => undefined);
    return true;
  }

  private addNewSkins(ids: SkinId[]): void {
    this.pendingSkins.push(...ids);
    this.unseenSkins.push(...ids);
  }
  /** Fetch a fresh handful of the day's best runs. Fails quietly: the arena then just has more bots. */
  async refreshGhosts(): Promise<void> {
    try {
      const { runs, champion } = await api.runs();
      this.champion = champion?.username ?? null;
      const out: GhostSpec[] = [];
      const add = (r: DailyRun): void => {
        const path = decodePath(r.path);
        if (!path || out.some((g) => g.username === r.username)) return;
        out.push({
          username: r.username,
          path,
          runId: r.id,
          ...(r.team ? { team: r.team } : {}),
          ...(r.skin ? { skin: r.skin } : {}),
          ...(r.winner ? { winner: true } : {}),
          ...(r.bounty ? { bounty: true } : {}),
        });
      };
      // Yesterday's champion goes first so they always make the cut (unless that is you: you wear the crown yourself).
      if (champion?.run && champion.username !== playerName()) add(champion.run);
      for (const r of runs) add(r);
      this.ghosts = out;
    } catch {
      // Keep what we had.
    }
  }

  /** Pick a team (or, with null, let the server put you on the smaller one). The first answer is final for the day. */
  async chooseTeam(want: Team | null): Promise<Team | null> {
    try {
      const r = await api.team(want);
      this.team = r.team;
      this.teams = r.teams;
      return r.team;
    } catch {
      return this.team;
    }
  }

  /** The title screen is showing the ghost-kill line: keep it for this visit and reset the server's counter. */
  markGhostKillsShown(): void {
    if (this.ghostKills <= 0) return;
    this.ghostKillsShown = this.ghostKills;
    this.ghostKills = 0;
    void api.ghostKillsSeen().catch(() => undefined);
  }

  /** "Post my run": a comment as you, once a day. Resolves with what to tell the player. */
  async postRun(): Promise<{ ok: boolean; bounty: boolean; message: string }> {
    try {
      const r = await api.postRun();
      this.posted = true;
      return { ok: true, bounty: r.bounty, message: '' };
    } catch (e) {
      return { ok: false, bounty: false, message: e instanceof Error ? e.message : 'Could not post.' };
    }
  }

  async equip(skin: SkinId): Promise<void> {
    try {
      this.equipped = (await api.skin(skin)).equipped;
    } catch {
      // Locked or offline: stay as you are.
    }
  }

  /** A player who has never finished a round (and never skipped the intro) gets the guided intro when they press PLAY. */
  needsTutorial(): boolean {
    return !this.tutorialDone && !tutorialSeenLocally();
  }
  /** The intro was finished or skipped: remember it here, and on the server (best effort). */
  finishTutorial(): void {
    this.tutorialDone = true;
    rememberTutorialLocally();
    void api.tutorialDone().catch(() => undefined);
  }
  /** Tell the server a round began, so it can time it. */
  roundStarted(): void {
    void api.roundStart().catch(() => undefined);
  }

  /** Send a finished round. The server works out the score and keeps your best of the day. */
  async submit(stats: RoundStats, path: string, won: boolean, mode: GameMode): Promise<RoundResponse | null> {
    try {
      const r = await api.round({ stats, mode, path, won });
      this.board = r.board;
      this.teams = r.teams;
      this.addNewSkins(r.newSkins);
      if (r.accepted) this.roundsPlayed++;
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
