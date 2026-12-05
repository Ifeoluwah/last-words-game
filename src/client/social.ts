import * as Phaser from 'phaser';
import { toTagCoord } from '../shared/tags.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { World } from '../shared/snake/types.ts';
import { judgeDeath, noRevenge, revengeSnake } from '../shared/snake/revenge.ts';
import type { Revenge } from '../shared/snake/revenge.ts';
import type { Snake } from '../shared/snake/types.ts';
import { api } from './api.ts';
import type { DailyState } from './dailyState.ts';
import { MarkView } from './marks.ts';
import { playerName } from './playerName.ts';
import { TagsView } from './tagsView.ts';
import { lastWordsBox } from './ui/lastWords.ts';
import { skinButton } from './ui/skinPicker.ts';
import { hookLines, teamBar } from './ui/splashExtras.ts';
import { showTagPopup } from './ui/tagPopup.ts';
import type { TitleExtras } from './ui/titleScreen.ts';

type Banner = (headline: string, blurb: string) => void;

/**
 * The parts of the game that tie you to other Redditors: last-words tags, bounty and revenge ghosts, and the
 * ghost-kill report that feeds "your ghost killed N Redditors".
 */
export class Social {
  bountyKills = 0;
  revengeKills = 0;
  private revenge: Revenge = noRevenge();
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
    this.revenge = noRevenge();
    this.tags.set(this.daily.tags);
  }

  /** A snake died. Handles a ghost or live player killing you (revenge target, kill report) and you killing a bounty or revenge target. */
  onDeath(w: World, victimId: number, killerId: number | null): void {
    const out = judgeDeath(w, this.revenge, victimId, killerId);
    if (out.kind === 'new-target') {
      // Only a ghost snake has a run to credit; a live player has no ghost to report.
      if (out.killer.replay) void api.ghostKill(out.killer.replay.runId).catch(() => undefined);
    } else if (out.kind === 'revenge') {
      this.revengeKills++;
      this.banner(`REVENGE ON ${out.victim.name}!`, `+${TUNING.bonus.revenge} points`);
    } else if (out.kind === 'bounty') {
      this.bountyKills++;
      this.banner('BOUNTY CLAIMED', `${out.victim.name}  +${TUNING.bonus.bounty} points`);
    }
  }
  update(w: World, me: Snake | undefined, view: Phaser.Geom.Rectangle, zoom: number, time: number, inPlay: boolean): void {
    this.marks.update(w, me, revengeSnake(w, this.revenge), view, zoom, time);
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

/** The server-driven parts of the title screen: come-back lines, team totals, and the skin picker button. */
export const splashExtras = (daily: DailyState): TitleExtras => ({
  hooks: hookLines({
    ghostKills: daily.ghostKillsShown,
    streak: daily.streak,
    yesterday: daily.yesterday ? { winner: daily.yesterday.winner, dayNumber: daily.yesterday.dayNumber } : null,
  }),
  teamBar: teamBar(daily.teams, daily.team),
  skinButton: skinButton({
    unlocked: daily.unlocked,
    equipped: daily.equipped,
    career: daily.career,
    unseen: daily.unseenSkins,
    equip: (id) => void daily.equip(id),
  }),
});
