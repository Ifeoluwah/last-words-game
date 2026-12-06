import * as Phaser from 'phaser';
import { TUNING } from '../shared/snake/tuning.ts';
import type { World } from '../shared/snake/types.ts';
import { judgeDeath, noRevenge, revengeSnake } from '../shared/snake/revenge.ts';
import type { Revenge } from '../shared/snake/revenge.ts';
import type { Snake } from '../shared/snake/types.ts';
import { api } from './api.ts';
import type { DailyState } from './dailyState.ts';
import { MarkView } from './marks.ts';
import { skinButton } from './ui/skinPicker.ts';
import { hookLines } from './ui/splashExtras.ts';
import type { TitleExtras } from './ui/titleScreen.ts';

type Banner = (headline: string, blurb: string) => void;

/**
 * The parts of the game that tie you to other Redditors: bounty and revenge ghosts, and the
 * ghost-kill report that feeds "your ghost killed N Redditors".
 */
export class Social {
  bountyKills = 0;
  revengeKills = 0;
  /** Team War: snakes eaten from the other team this round. */
  rivalKills = 0;
  private revenge: Revenge = noRevenge();
  private readonly marks: MarkView;
  constructor(
    scene: Phaser.Scene,
    private readonly banner: Banner,
  ) {
    this.marks = new MarkView(scene);
  }
  /** A new round: the counters start at zero. */
  reset(): void {
    this.bountyKills = 0;
    this.revengeKills = 0;
    this.rivalKills = 0;
    this.revenge = noRevenge();
  }

  /** A snake died. Handles a ghost or live player killing you (revenge target, kill report) and you killing a bounty or revenge target. */
  onDeath(w: World, victimId: number, killerId: number | null): void {
    const out = judgeDeath(w, this.revenge, victimId, killerId);
    const rival = this.isRivalKo(w, victimId, killerId);
    const note = rival ? `  +RIVAL KO ${TUNING.team.rivalKo}` : '';
    if (rival) this.rivalKills++;
    if (out.kind === 'new-target') {
      // Only a ghost snake has a run to credit; a live player has no ghost to report.
      if (out.killer.replay) void api.ghostKill(out.killer.replay.runId).catch(() => undefined);
    } else if (out.kind === 'revenge') {
      this.revengeKills++;
      this.banner(`REVENGE ON ${out.victim.name}!`, `+${TUNING.bonus.revenge} points${note}`);
    } else if (out.kind === 'bounty') {
      this.bountyKills++;
      this.banner('BOUNTY CLAIMED', `${out.victim.name}  +${TUNING.bonus.bounty} points${note}`);
    } else if (rival) {
      this.banner('RIVAL KO!', `+${TUNING.team.rivalKo} points`);
    }
  }
  /** Team War only: you killed a snake that wears the other team's badge. */
  private isRivalKo(w: World, victimId: number, killerId: number | null): boolean {
    if (!w.teamWar || killerId === null || killerId !== w.playerId) return false;
    const victim = w.snakes.find((s) => s.id === victimId);
    const me = w.snakes.find((s) => s.id === killerId);
    return victim?.team !== undefined && me?.team !== undefined && victim.team !== me.team;
  }
  update(w: World, me: Snake | undefined, view: Phaser.Geom.Rectangle, zoom: number, time: number, inPlay: boolean): void {
    // The title screen's arena shows no labels at all, so nothing pokes out from behind the cards.
    if (inPlay) this.marks.update(w, me, revengeSnake(w, this.revenge), view, zoom, time);
    else this.marks.hide();
  }

}

/** The server-driven parts of the title screen: come-back lines and the skin picker button. */
export const splashExtras = (daily: DailyState, scene: Phaser.Scene): TitleExtras => ({
  hooks: hookLines({
    ghostKills: daily.ghostKillsShown,
    streak: daily.streak,
    yesterday: daily.yesterday ? { winner: daily.yesterday.winner, dayNumber: daily.yesterday.dayNumber } : null,
  }),
  skinButton: skinButton(
    {
      unlocked: daily.unlocked,
      equipped: daily.equipped,
      career: daily.career,
      unseen: daily.unseenSkins,
      equip: (id) => void daily.equip(id),
    },
    scene,
  ),
});
