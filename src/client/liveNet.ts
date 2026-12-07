import { LIVE, packState, parseLiveMsg } from '../shared/live.ts';
import type { LiveEvent, LiveMsg } from '../shared/live.ts';
import { takeSnip } from '../shared/snake/combat.ts';
import { addLiveSnake, findLive, killLive, liveSnakes, pushLiveState, removeAllLive, removeLive } from '../shared/snake/liveWorld.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { getSnake } from '../shared/snake/world.ts';
import { publicLink } from './api.ts';
import type { LiveLink } from './api.ts';
import { openChannel } from './liveTransport.ts';
import type { Channel } from './liveTransport.ts';

const PARAMS = new URLSearchParams(window.location.search);
/** ?live=0 turns live play off (to test the fallback); ?livefail=1 makes it fail after joining. */
const DISABLED = PARAMS.get('live') === '0';
const FORCE_FAIL = PARAMS.has('livefail');

type Callbacks = {
  /** A remote player sent an emote. */
  onEmote: (snake: Snake, index: number) => void;
  /** A remote player used their lunge. */
  onLunge: (snake: Snake) => void;
  /** Live play switched itself off after it had been on (a friend match shows "Live connection lost"). */
  onLost?: (why: string) => void;
};

/**
 * Everything about playing with other Redditors, behind one rule: if anything goes wrong, live play switches itself
 * off and the arena carries on with bots and ghosts. No call here waits for the network, and nothing throws.
 *
 * Other players' snakes are drawn only; each client decides its own deaths and reports them (see shared/snake/liveWorld.ts).
 */
export class LiveNet {
  private status: 'off' | 'joining' | 'on' = 'off';
  private room = 0;
  private pid = 0;
  private channel: Channel | null = null;
  private world: World | null = null;
  private generation = 0;
  private inbox: LiveMsg[] = [];
  private sendClock = 0;
  private inFlight = false;
  private failures = 0;
  private up = false;
  private waitedFor = 0;
  private lastCount = -1;
  private link: LiveLink = publicLink;
  /** Who a player we missed the join of is taken to be: in a friend match we know it is the friend. */
  private expected: { n: string; sk?: string } | null = null;
  /** Why it is off, for the console (never shown to the player). */
  reason = '';

  constructor(private readonly cb: Callbacks) {}

  get active(): boolean {
    return this.status === 'on';
  }

  /** Your slot in the room (0 when not live). */
  get slot(): number {
    return this.status === 'on' ? this.pid : 0;
  }

  /** Try to join a room for this world (the public rooms, or a friend match). Returns at once; the join happens in the background. */
  start(w: World, link: LiveLink = publicLink, expected: { n: string; sk?: string } | null = null): void {
    this.stop();
    if (DISABLED) return;
    this.world = w;
    this.link = link;
    this.expected = expected;
    this.status = 'joining';
    const gen = ++this.generation;
    void link
      .join()
      .then((r) => {
        if (gen !== this.generation || this.world !== w) return;
        if (r.room === null || FORCE_FAIL) {
          this.shutdown(r.room === null ? 'rooms full' : 'forced failure');
          return;
        }
        this.room = r.room;
        this.pid = r.pid;
        this.status = 'on';
        this.up = false;
        this.waitedFor = 0;
        this.channel = openChannel(
          r.channel,
          (data) => this.receive(gen, data),
          () => {
            if (gen === this.generation) {
              this.up = true;
              this.waitedFor = 0;
            }
          },
          () => {
            if (gen === this.generation) this.up = false;
          },
        );
        for (const p of r.players) {
          const s = addLiveSnake(w, p);
          if (p.d) pushLiveState(w, s, p.d);
        }
      })
      .catch(() => {
        if (gen === this.generation) this.shutdown('join failed');
      });
  }

  private receive(gen: number, data: unknown): void {
    if (gen !== this.generation) return;
    const msg = parseLiveMsg(data);
    if (!msg || msg.p === this.pid) return;
    if (this.inbox.length < 300) this.inbox.push(msg);
  }

  /** Apply what arrived. Called once a frame, so the world is only ever changed in step with the game. */
  private apply(w: World, me: Snake | undefined): void {
    const batch = this.inbox;
    this.inbox = [];
    for (const m of batch) {
      if (m.t === 'j') {
        const s = addLiveSnake(w, { p: m.p, n: m.n, ...(m.tm ? { tm: m.tm } : {}), ...(m.sk ? { sk: m.sk } : {}), ...(m.w ? { w: true } : {}) });
        s.name = `u/${m.n}`;
        continue;
      }
      if (m.t === 'x') {
        removeLive(w, m.p);
        continue;
      }
      // Someone whose join we missed still gets a snake.
      const s = findLive(w, m.p) ?? addLiveSnake(w, { p: m.p, n: this.expected?.n ?? 'Redditor', ...(this.expected?.sk ? { sk: this.expected.sk } : {}) });
      if (m.t === 's') pushLiveState(w, s, m.d);
      else if (m.t === 'd') {
        const killer = m.k === undefined ? null : m.k === this.pid ? (me?.id ?? null) : (findLive(w, m.k)?.id ?? null);
        killLive(w, s, killer, killer === null ? m.kn : undefined);
      } else if (m.t === 'n') {
        if (m.to === this.pid && me) takeSnip(w, me, s);
      } else if (m.t === 'l') this.cb.onLunge(s);
      else if (m.t === 'e') this.cb.onEmote(s, m.i);
    }
  }

  /** Call every frame. Applies messages, posts your state four times a second, and checks that live is still healthy. */
  update(w: World, me: Snake | undefined, dt: number): void {
    if (this.status === 'off' || this.world !== w) return;
    if (this.status === 'on') {
      this.apply(w, me);
      for (const s of liveSnakes(w)) {
        if (s.live && w.round.t - s.live.lastAt > LIVE.staleSeconds) removeLive(w, s.live.pid);
      }
      // If the channel never connects, or stays down, live is not going to work: stop trying.
      this.waitedFor = this.up ? 0 : this.waitedFor + dt;
      if (this.waitedFor > LIVE.staleSeconds) {
        this.shutdown('channel down');
        return;
      }
      const count = liveSnakes(w).length;
      if (count !== this.lastCount) {
        this.lastCount = count;
        console.info(`[live] ${count} other player(s) in room ${this.room}`);
      }
      this.sendClock += dt;
      if (me && this.sendClock >= 1 / LIVE.stateHz && !this.inFlight) {
        this.sendClock = 0;
        this.postState(w, me);
      }
    }
  }

  private postState(w: World, me: Snake): void {
    const gen = this.generation;
    const alive = me.alive && w.ghost === null;
    const d = packState({ x: me.x, y: me.y, angle: me.angle, mass: me.mass, boosting: me.boosting, alive });
    this.inFlight = true;
    void this.link
      .state(this.room, this.pid, d)
      .then(() => {
        if (gen === this.generation) this.failures = 0;
      })
      .catch(() => {
        if (gen === this.generation && ++this.failures >= LIVE.maxFailures) this.shutdown('too many failures');
      })
      .finally(() => {
        this.inFlight = false;
      });
  }

  /** Send an event at once (death, snip, lunge, emote). Failures are ignored: it is only a courtesy to the others. */
  send(e: LiveEvent): void {
    if (this.status !== 'on') return;
    void this.link.event(this.room, this.pid, e).catch(() => undefined);
  }

  /** You died. `killer` is whoever did it, if any. */
  sendDeath(w: World, me: Snake, killerId: number | null): void {
    const killer = getSnake(w, killerId);
    const k = killer?.live?.pid;
    this.send({ t: 'd', x: me.x, y: me.y, m: me.mass, ...(k ? { k } : {}), ...(killer && !k ? { kn: killer.name.slice(0, 24) } : {}) });
  }

  /** Turn live play off for good (until the next round) and put the arena back to bots and ghosts. */
  private shutdown(why: string): void {
    this.reason = why;
    console.info(`[live] off: ${why}`);
    this.teardown(true);
    this.cb.onLost?.(why);
  }

  /** Leave the room and the channel. */
  stop(): void {
    this.teardown(false);
  }

  private teardown(keepReason: boolean): void {
    const w = this.world;
    const wasOn = this.status === 'on';
    this.generation++;
    this.channel?.close();
    this.channel = null;
    if (wasOn && this.pid > 0) void this.link.leave(this.room, this.pid).catch(() => undefined);
    if (w) removeAllLive(w);
    this.status = 'off';
    this.world = null;
    this.inbox = [];
    this.inFlight = false;
    this.failures = 0;
    this.sendClock = 0;
    this.lastCount = -1;
    this.room = 0;
    this.pid = 0;
    if (!keepReason) this.reason = '';
  }
}
