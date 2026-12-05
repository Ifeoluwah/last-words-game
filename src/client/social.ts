import * as Phaser from 'phaser';
import { toTagCoord } from '../shared/tags.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { World } from '../shared/snake/types.ts';
import { getSnake } from '../shared/snake/world.ts';
import type { Snake } from '../shared/snake/types.ts';
import { api } from './api.ts';
import type { DailyState } from './dailyState.ts';
import { MarkView } from './marks.ts';
import { playerName } from './playerName.ts';
import { TagsView } from './tagsView.ts';
import { lastWordsBox } from './ui/lastWords.ts';
import { hookLines, skinRow, teamBar, teamPicker } from './ui/splashExtras.ts';
import { showTagPopup } from './ui/tagPopup.ts';

type Banner = (headline: string, blurb: string) => void;

/**
 * The parts of the game that tie you to other Redditors: last-words tags, bounty and revenge ghosts, and the
 * ghost-kill report that feeds "your ghost killed N Redditors".
 */
export class Social {
  bountyKills = 0;
  revengeKills = 0;
  private revengeId: number | null = null;
  private readonly marks: MarkView;
  private readonly tags: TagsView;

  constructor(
    scene: Phaser.Scene,
    private readonly daily: DailyState,
    private readonly banner: Banner,
  ) {
    this.marks = new MarkView(scene);
    this.tags = new TagsView(scene, (tag, x, y) => {
      showTagPopup(tag, x, y, tag.username === playerName(), this.daily.tagVotes[tag.id] ?? 0, async (value) => {
        try {
          const r = await api.tagVote(tag.id, value);
          this.daily.tagVotes[tag.id] = r.myVote;
          return { score: r.score, myVote: r.myVote };
        } catch {
          return null;
        }
      });
    });
  }

  /** A new round: today's tags go up, and the counters start at zero. */
  reset(): void {
    this.bountyKills = 0;
    this.revengeKills = 0;
    this.revengeId = null;
    this.tags.set(this.daily.tags);
  }

  /** A snake died. Handles a ghost killing you (revenge target, kill report) and you killing a bounty or revenge ghost. */
  onDeath(w: World, victimId: number, killerId: number | null): void {
    const victim = getSnake(w, victimId);
    const killer = getSnake(w, killerId);
    if (!victim) return;
    if (victim.id === w.playerId && killer?.replay) {
      this.revengeId = killer.id;
      void api.ghostKill(killer.replay.runId).catch(() => undefined);
    }
    if (killer?.id === w.playerId && victim.replay) {
      if (victim.id === this.revengeId) {
        this.revengeKills++;
        this.revengeId = null;
        this.banner(`REVENGE ON ${victim.name}!`, `+${TUNING.bonus.revenge} points`);
      } else if (victim.replay.bounty) {
        this.bountyKills++;
        this.banner('BOUNTY CLAIMED', `${victim.name}  +${TUNING.bonus.bounty} points`);
      }
    }
  }

  private revengeTarget(w: World): Snake | undefined {
    const s = getSnake(w, this.revengeId);
    return s && s.alive ? s : undefined;
  }

  update(w: World, me: Snake | undefined, view: Phaser.Geom.Rectangle, zoom: number, time: number, inPlay: boolean): void {
    this.marks.update(w, me, this.revengeTarget(w), view, zoom, time);
    this.tags.update(view, zoom, inPlay);
  }

  /** The chips and text box for the death card. The message is saved where you died. */
  lastWords(x: number, y: number): HTMLElement {
    return lastWordsBox(async (text) => {
      try {
        const r = await api.lastWords({ x: toTagCoord(x), y: toTagCoord(y), text });
        if (r.grave) {
          this.tags.add(r.grave);
          return { tag: r.grave };
        }
        return { reason: r.rejected ?? 'Could not save that.' };
      } catch {
        return { reason: 'Network hiccup. Try again.' };
      }
    });
  }
}

/** Team picker, team totals, skins and the come-back lines for the title screen. */
export const splashExtras = (daily: DailyState, repaint: () => void): HTMLElement[] => {
  const kills = daily.ghostKillsShown;
  return [
    ...hookLines({
      ghostKills: kills,
      streak: daily.streak,
      yesterday: daily.yesterday ? { winner: daily.yesterday.winner, dayNumber: daily.yesterday.dayNumber } : null,
    }),
    teamPicker(daily.team, (t) => void daily.chooseTeam(t).then(repaint)),
    teamBar(daily.teams, daily.team),
    skinRow(daily.unlocked, daily.equipped, daily.career, (id) => void daily.equip(id)),
  ];
};
