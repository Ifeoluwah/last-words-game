import * as Phaser from 'phaser';
import { QUICK_CHIPS } from '../shared/presets.ts';
import { sanitizeText } from '../shared/text.ts';
import type { Cause, EchoPoint, Grave, LevelConfig } from '../shared/types.ts';
import { api } from './api.ts';
import { burst, ghostRise, shake, thud } from './fx.ts';
import type { GraveLayer } from './graves.ts';
import type { Session } from './session.ts';
import { isTouchDevice } from './touchControls.ts';
import { toast } from './ui/dom.ts';
import { openDeathPanel } from './ui/deathPanel.ts';

export type Death = { x: number; y: number; cause: Cause; echo: EchoPoint[] };

export type DeathDeps = {
  scene: Phaser.Scene;
  level: LevelConfig;
  layer: GraveLayer;
  sess: Session;
  hideSprite: () => void;
  respawn: () => void;
  onStats: () => void;
};

/** Everything that happens between dying and respawning. Skip is instant; saving a grave is optimistic. */
export class DeathFlow {
  private closePanel: (() => void) | null = null;

  constructor(private readonly d: DeathDeps) {}

  get open(): boolean {
    return this.closePanel !== null;
  }

  handle(death: Death): void {
    const { sess } = this.d;
    sess.deaths++;
    sess.causes[death.cause]++;
    sess.data.stats.deaths++;
    this.d.onStats();
    // 60 ms hit-stop, then burst, shake and thud, then the panel.
    this.d.scene.time.delayedCall(60, () => {
      this.d.hideSprite();
      burst(this.d.scene, death.x, death.y - 8);
      ghostRise(this.d.scene, death.x, death.y);
      shake(this.d.scene);
      thud();
      const chips = [...new Set([...QUICK_CHIPS, ...(this.d.level.chips ?? [])])];
      this.closePanel = openDeathPanel({
        cause: death.cause,
        chips,
        autofocus: !isTouchDevice(),
        onSkip: () => this.skip(death),
        onLeave: (text) => this.leave(death, text),
      });
    });
  }

  private finish(): void {
    this.closePanel = null;
    this.d.respawn();
  }

  private skip(death: Death): void {
    this.finish();
    api
      .death({ x: death.x, y: death.y, cause: death.cause, echo: death.echo })
      .then((r) => {
        this.d.sess.data.stats.deaths = Math.max(this.d.sess.data.stats.deaths, r.deaths);
        this.d.onStats();
      })
      .catch(() => undefined);
  }

  private leave(death: Death, raw: string): void {
    const text = sanitizeText(raw);
    if (!text) {
      this.skip(death);
      return;
    }
    const { layer, sess } = this.d;
    const prevId = layer.mine;
    const prev = prevId ? layer.get(prevId) : undefined;
    const temp: Grave = {
      id: `tmp${Date.now().toString(36)}`,
      username: sess.data.me.username,
      x: death.x,
      y: death.y,
      text,
      score: 0,
      createdAt: Date.now(),
      cause: death.cause,
      echo: death.echo,
    };
    layer.add(temp, true);
    sess.lastWords = text;
    this.finish();
    api
      .death({ x: death.x, y: death.y, cause: death.cause, text, echo: death.echo })
      .then((r) => {
        sess.data.stats.deaths = Math.max(sess.data.stats.deaths, r.deaths);
        this.d.onStats();
        if (r.grave) {
          layer.replace(temp.id, r.grave);
          sess.data.me.myGraveId = r.grave.id;
          return;
        }
        this.rollback(temp.id, prev);
        toast(r.rejected ?? 'Your last words were not saved.');
      })
      .catch((e: unknown) => {
        this.rollback(temp.id, prev);
        toast(e instanceof Error ? e.message : 'Your last words were not saved.');
      });
  }

  private rollback(tempId: string, prev: Grave | undefined): void {
    this.d.layer.remove(tempId);
    if (prev) this.d.layer.add(prev, true);
  }
}
