import { connectRealtime } from '@devvit/web/client';
import * as Phaser from 'phaser';
import { voteChannel } from '../shared/api.ts';
import { nextVote } from '../shared/ranking.ts';
import { isRecord } from '../shared/validate.ts';
import { api } from './api.ts';
import type { EchoPlayer } from './echo.ts';
import type { GraveLayer } from './graves.ts';
import type { Session } from './session.ts';
import { toast } from './ui/dom.ts';
import { openGraveCard } from './ui/graveCard.ts';
import type { GraveCard } from './ui/graveCard.ts';

/** Tapping graves, voting (optimistic, with rollback) and live vote events. */
export class Interactions {
  private card: GraveCard | null = null;
  private readonly inflight = new Set<string>();
  /** Set by the scene while the death panel is open so taps do not stack panels. */
  blocked = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer: GraveLayer,
    private readonly sess: Session,
    private readonly echoes: EchoPlayer,
  ) {
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p.worldX, p.worldY));
    void this.listen();
  }

  private tap(x: number, y: number): void {
    if (this.blocked) return;
    // Aim for ~30 screen pixels regardless of how far the canvas is scaled down.
    const radius = Math.max(22, 30 / this.scene.scale.displayScale.x);
    const cell = this.layer.cellAt(x, y, radius);
    this.card?.close();
    if (!cell) return;
    const ids = cell.graves.map((g) => g.id);
    this.card = openGraveCard(ids, {
      lookup: (id) => this.layer.get(id),
      myVote: (id) => this.sess.data.me.myVotes[id] ?? 0,
      isMine: (id) => this.layer.isMine(id),
      canVote: this.sess.data.me.loggedIn,
      onVote: (id, v) => this.vote(id, v),
      onReplay: (id) => {
        const g = this.layer.get(id);
        if (g) this.echoes.play(g);
      },
      onClose: () => {
        this.card = null;
      },
    });
  }

  closeCard(): void {
    this.card?.close();
  }

  private vote(id: string, value: 1 | -1): void {
    const g = this.layer.get(id);
    if (!g || g.official || this.inflight.has(id) || id.startsWith('tmp')) return;
    const votes = this.sess.data.me.myVotes;
    const prev = votes[id] ?? 0;
    const next = nextVote(prev, value);
    const delta = next - prev;
    this.inflight.add(id);
    this.apply(id, g.score + delta, next);
    if (next === 1) this.layer.sparkle(id);
    if (next === -1) this.layer.shiver(id);
    api
      .vote({ graveId: id, value })
      .then((r) => this.apply(id, r.score, r.myVote))
      .catch((e: unknown) => {
        this.apply(id, g.score, prev);
        toast(e instanceof Error ? e.message : 'Vote failed.');
      })
      .finally(() => this.inflight.delete(id));
  }

  private apply(id: string, score: number, myVote: -1 | 0 | 1): void {
    if (myVote === 0) delete this.sess.data.me.myVotes[id];
    else this.sess.data.me.myVotes[id] = myVote;
    this.layer.setScore(id, score);
    this.card?.refresh();
  }

  /** Other players' votes arrive live and make graves sparkle or shiver. */
  private async listen(): Promise<void> {
    try {
      await connectRealtime({
        channel: voteChannel(this.sess.data.postId),
        onMessage: (msg: unknown) => {
          if (!isRecord(msg) || msg.type !== 'vote') return;
          const { graveId, score, dir } = msg;
          if (typeof graveId !== 'string' || typeof score !== 'number' || this.inflight.has(graveId)) return;
          if (!this.layer.get(graveId)) return;
          this.layer.setScore(graveId, score);
          if (dir === 1) this.layer.sparkle(graveId);
          else this.layer.shiver(graveId);
          this.card?.refresh();
        },
      });
    } catch (e) {
      console.warn('realtime unavailable', e);
    }
  }
}
