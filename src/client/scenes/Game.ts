import * as Phaser from 'phaser';
import { api } from '../api.ts';
import { Backdrop } from '../backdrop.ts';
import { Darkness } from '../darkness.ts';
import { DeathFlow } from '../deathFlow.ts';
import { EchoPlayer, EchoRecorder } from '../echo.ts';
import { FogView } from '../fogView.ts';
import { airRing, dust, sfx } from '../fx.ts';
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
import { VIEW_H, VIEW_W } from '../view.ts';
import { MODIFIER_NAMES } from '../../shared/modifiers.ts';
import { spawnState, step } from '../../shared/sim/step.ts';
import { DT, FX } from '../../shared/sim/types.ts';
import type { PlayerState, SimOptions } from '../../shared/sim/types.ts';

const GATE_POLL_MS = 30_000;
/** The player sits this far down the screen so you see more of what is above. */
const CAMERA_ANCHOR = 0.6;

export class Game extends Phaser.Scene {
  private state!: PlayerState;
  private opts!: SimOptions;
  private acc = 0;
  private view!: PlayerView;
  private levelView!: LevelView;
  private backdrop!: Backdrop;
  private fog: FogView | null = null;
  private layer!: GraveLayer;
  private peek!: Peek;
  private recorder = new EchoRecorder();
  private flow!: DeathFlow;
  private inter!: Interactions;
  private darkness: Darkness | null = null;
  private gate: GateView | null = null;
  private hudLeft!: HTMLElement;
  private hudRight!: HTMLElement;
  private phase: 'play' | 'dead' | 'won' = 'play';
  private bestHeight = 0;

  constructor() {
    super('Game');
  }

  create(): void {
    const sess = session();
    const { level, modifier } = sess.data;
    this.scale.setGameSize(VIEW_W, VIEW_H);
    this.opts = { modifier, gateOpen: sess.data.gateOpen };
    this.acc = 0;
    this.phase = 'play';
    this.recorder = new EchoRecorder();

    this.backdrop = new Backdrop(this, level.width, level.height);
    this.levelView = new LevelView(this, level);
    this.gate = buildHazards(this, level);
    this.layer = new GraveLayer(this, sess.data.me.myGraveId);
    this.layer.load(sess.data.graves);
    this.view = new PlayerView(this);
    this.fog = level.fog ? new FogView(this, level) : null;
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
      this.darkness = new Darkness(this);
      this.darkness.setGraves(sess.data.graves);
    }

    const hud = h('div', 'hud');
    this.hudLeft = h('span');
    this.hudRight = h('span');
    hud.append(this.hudLeft, this.hudRight);
    overlay().append(hud);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      hud.remove();
      echoes.stop();
      this.inter.closeCard();
    });

    this.cameras.main.setBackgroundColor(0x0d0720);
    this.time.addEvent({ delay: GATE_POLL_MS, loop: true, callback: () => void this.pollGate() });
    this.respawn();
    this.refreshHud();
  }

  private respawn(): void {
    this.state = spawnState(session().data.level);
    this.acc = 0;
    this.phase = 'play';
    this.bestHeight = 0;
    this.recorder.clear();
    clearInput();
    this.view.show(true);
    this.view.sync(this.state);
    this.followCamera(0, true);
    this.inter.blocked = false;
  }

  /** Metres climbed above the spawn point. */
  private heightM(): number {
    const { level } = session().data;
    return Math.max(0, Math.round((level.spawn.y - (this.state.y + 16)) / 10));
  }

  private refreshHud(): void {
    const { data } = session();
    const mod = data.modifier ? ` · CURSED SUNDAY: ${MODIFIER_NAMES[data.modifier]}` : '';
    this.hudLeft.textContent = `Day ${data.dayNumber} · ${data.level.name}${mod}`;
    this.hudRight.textContent = `▲ ${this.bestHeight}m  ☠ ${data.stats.deaths}`;
    if (data.level.gate) this.gate?.update(data.stats.deaths, this.opts.gateOpen);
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

  /** Scroll up with the player; never past the bottom or top of the tower. */
  private followCamera(delta: number, snap = false): void {
    const { level } = session().data;
    const cam = this.cameras.main;
    const target = Phaser.Math.Clamp(this.state.y - VIEW_H * CAMERA_ANCHOR, 0, Math.max(0, level.height - VIEW_H));
    const k = snap ? 1 : 1 - Math.exp(-delta / 1000 * 9);
    cam.scrollY += (target - cam.scrollY) * k;
    cam.scrollX = 0;
  }

  /** Sound and particles for what the sim reported this frame. */
  private playFx(flags: number): void {
    const s = this.state;
    if (flags & FX.JUMP) {
      sfx.jump();
      dust(this, s.x + 6, s.y + 16);
    }
    if (flags & FX.DOUBLE) {
      sfx.double();
      airRing(this, s.x + 6, s.y + 16);
    }
    if (flags & FX.WALL_JUMP) {
      sfx.wallJump();
      dust(this, s.x + 6 - s.facing * 6, s.y + 8, s.facing);
    }
    if (flags & FX.DASH) sfx.dash();
  }

  override update(_time: number, delta: number): void {
    this.backdrop.update(delta);
    if (this.phase !== 'play') return;
    const { level } = session().data;
    this.acc += Math.min(delta, 100) / 1000;
    let flags = 0;
    while (this.acc >= DT && this.phase === 'play') {
      this.acc -= DT;
      step(level, this.state, readInput(), this.opts);
      flags |= this.state.fx;
      this.recorder.push(this.state.x + 6, this.state.y + 16);
      if (this.state.dead) this.onDeath(this.state.dead);
      else if (this.state.won) this.onWin();
    }
    this.playFx(flags);
    const m = this.heightM();
    if (m > this.bestHeight) {
      this.bestHeight = m;
      this.refreshHud();
    }
    this.levelView.update(this.state.tick);
    this.view.sync(this.state);
    this.view.trail(this.state);
    this.followCamera(delta);
    this.fog?.update(this.state.tick, this.cameras.main.scrollY, delta);
    this.peek.update(this.state.x + 6, this.state.y + 16);
    this.darkness?.update(this.cameras.main.scrollX, this.cameras.main.scrollY, this.state.x + 6, this.state.y + 8);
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
    api
      .clear({ deaths: sess.deaths })
      .then((r) => {
        sess.data.stats.clears = r.clears;
      })
      .catch(() => undefined);
    this.scene.start('Clear');
  }
}
