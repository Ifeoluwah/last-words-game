import { css } from '../../shared/theme.ts';
import * as Phaser from 'phaser';
import { api } from '../api.ts';
import { Backdrop } from '../backdrop.ts';
import { Darkness } from '../darkness.ts';
import { DeathFlow } from '../deathFlow.ts';
import { EchoPlayer, EchoRecorder } from '../echo.ts';
import { GraveLayer } from '../graves.ts';
import { buildHazards } from '../hazards.ts';
import type { GateView } from '../hazards.ts';
import { clearInput, readInput } from '../input.ts';
import { Interactions } from '../interactions.ts';
import { LevelView } from '../level.ts';
import { Peek } from '../peek.ts';
import { PlayerView } from '../player.ts';
import { session } from '../session.ts';
import { h, overlay } from '../ui/dom.ts';
import { MODIFIER_NAMES } from '../../shared/modifiers.ts';
import { spawnState, step } from '../../shared/sim/step.ts';
import { DT } from '../../shared/sim/types.ts';
import type { PlayerState, SimOptions } from '../../shared/sim/types.ts';

const GATE_POLL_MS = 30_000;

export class Game extends Phaser.Scene {
  private state!: PlayerState;
  private opts!: SimOptions;
  private acc = 0;
  private view!: PlayerView;
  private levelView!: LevelView;
  private backdrop!: Backdrop;
  private layer!: GraveLayer;
  private peek!: Peek;
  private recorder = new EchoRecorder();
  private flow!: DeathFlow;
  private inter!: Interactions;
  private darkness: Darkness | null = null;
  private gate: GateView | null = null;
  private hud!: HTMLElement;
  private phase: 'play' | 'dead' | 'won' = 'play';

  constructor() {
    super('Game');
  }

  create(): void {
    const sess = session();
    const { level, modifier } = sess.data;
    this.opts = { modifier, gateOpen: sess.data.gateOpen };
    this.acc = 0;
    this.phase = 'play';
    this.recorder = new EchoRecorder();

    this.scale.setGameSize(level.width, level.height);
    this.backdrop = new Backdrop(this, level.width, level.height);
    this.levelView = new LevelView(this, level);
    this.gate = buildHazards(this, level);
    this.layer = new GraveLayer(this, sess.data.me.myGraveId);
    this.layer.load(sess.data.graves);
    this.view = new PlayerView(this);
    this.peek = new Peek(this, this.layer, level.width);
    const echoes = new EchoPlayer(this, () => sess.data.graves.map((g) => this.layer.get(g.id) ?? g));
    echoes.start();
    this.inter = new Interactions(this, this.layer, sess, echoes);
    this.flow = new DeathFlow({
      scene: this,
      level,
      layer: this.layer,
      sess,
      hideSprite: () => this.view.show(false),
      respawn: () => this.respawn(),
      onStats: () => this.refreshHud(),
    });
    if (modifier === 'pitch-black') {
      this.darkness = new Darkness(this, level.width, level.height);
      this.darkness.setGraves(sess.data.graves);
    }

    this.hud = h('div', 'hud');
    overlay().append(this.hud);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hud.remove();
      echoes.stop();
      this.inter.closeCard();
    });

    this.cameras.main.setBackgroundColor(css('night'));
    this.time.addEvent({ delay: GATE_POLL_MS, loop: true, callback: () => void this.pollGate() });
    this.respawn();
    this.refreshHud();
  }

  private respawn(): void {
    this.state = spawnState(session().data.level);
    this.acc = 0;
    this.phase = 'play';
    this.recorder.clear();
    clearInput();
    this.view.show(true);
    this.view.sync(this.state);
    this.inter.blocked = false;
  }

  private refreshHud(): void {
    const { data } = session();
    const mod = data.modifier ? `  ☾ CURSED SUNDAY: ${MODIFIER_NAMES[data.modifier]}` : '';
    this.hud.replaceChildren(
      h('span', '', `Day ${data.dayNumber} · ${data.level.name}${mod}`),
      h('span', '', `☠ ${data.stats.deaths}`),
    );
    const g = data.level.gate;
    if (g) this.gate?.update(data.stats.deaths, this.opts.gateOpen);
  }

  private async pollGate(): Promise<void> {
    try {
      const r = await api.gate();
      const { stats } = session().data;
      stats.deaths = Math.max(stats.deaths, r.deaths);
      this.opts.gateOpen = r.gateOpen;
      this.refreshHud();
    } catch {
      // Keep playing on a stale count.
    }
  }

  override update(_time: number, delta: number): void {
    this.backdrop.update(delta);
    if (this.phase !== 'play') return;
    const { level } = session().data;
    this.acc += Math.min(delta, 100) / 1000;
    while (this.acc >= DT && this.phase === 'play') {
      this.acc -= DT;
      step(level, this.state, readInput(), this.opts);
      this.recorder.push(this.state.x + 6, this.state.y + 16);
      if (this.state.dead) this.onDeath(this.state.dead);
      else if (this.state.won) this.onWin();
    }
    this.levelView.update(this.state.tick);
    this.view.sync(this.state);
    this.peek.update(this.state.x + 6, this.state.y + 16);
    this.darkness?.update(this.state.x + 6, this.state.y + 8);
  }

  private onDeath(cause: NonNullable<PlayerState['dead']>): void {
    this.phase = 'dead';
    this.inter.blocked = true;
    this.inter.closeCard();
    this.peek.hide();
    const { level } = session().data;
    this.flow.handle({
      x: Phaser.Math.Clamp(Math.round(this.state.x + 6), 0, level.width),
      y: Phaser.Math.Clamp(Math.round(this.state.y + 16), 0, level.height - 2),
      cause,
      echo: this.recorder.snapshot(),
    });
  }

  private onWin(): void {
    this.phase = 'won';
    const sess = session();
    sess.cleared = true;
    api.clear({ deaths: sess.deaths }).then((r) => {
      sess.data.stats.clears = r.clears;
    }).catch(() => undefined);
    this.scene.start('Clear');
  }
}
