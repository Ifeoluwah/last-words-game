import * as Phaser from 'phaser';
import { ROLE, css, num, snakeColor } from '../../shared/theme.ts';
import { DT, START_MASS } from '../../shared/snake/constants.ts';
import { TUNING } from '../../shared/snake/tuning.ts';
import type { RoundStats } from '../../shared/mission.ts';
import type { GameMode } from '../../shared/mode.ts';
import { bonusPoints, roundScore, standing, survivorBonus, teamWarScore } from '../../shared/snake/score.ts';
import { isUnderdog } from '../../shared/team.ts';
import { drainEvents, respawnPlayer, stepWorld } from '../../shared/snake/step.ts';
import type { SkinId } from '../../shared/skins.ts';
import type { Snake, World } from '../../shared/snake/types.ts';
import { modsFor } from '../../shared/daily.ts';
import { Trail } from '../../shared/snake/trail.ts';
import { lengthFor } from '../../shared/snake/constants.ts';
import { createWorld, getSnake, grantProtection, populate, refreshBody } from '../../shared/snake/world.ts';
import { ArenaView } from '../arenaView.ts';
import { DailyState } from '../dailyState.ts';
import { lightsOf } from '../darkView.ts';
import { DeathFx } from '../deathFx.ts';
import { SignatureView } from '../signatureView.ts';
import { GhostView } from '../ghostView.ts';
import { Controls } from '../controls.ts';
import { Hud } from '../hud.ts';
import { BoostHint, LungeHint } from '../hint.ts';
import { HotZoneHint } from '../hotHint.ts';
import { DIE_AFTER, DIES, PERF, START_AT, ROUND_OVERRIDE, TUTORIAL_FORCED, TUTORIAL_START, zoomFor } from '../arenaConfig.ts';
import { PathRecorder } from '../../shared/snake/replay.ts';
import { PauseGate } from '../pauseGate.ts';
import { OrbView } from '../orbView.ts';
import { playerName } from '../playerName.ts';
import { SnakeView } from '../snakeView.ts';
import { LifeView } from '../lifeView.ts';
import { isRaidBoss, withRaidBoss } from '../../shared/snake/raid.ts';
import { WakeView } from '../wakeView.ts';
import { createTutorialWorld } from '../../shared/snake/tutorial.ts';
import { CueView } from '../cueView.ts';
import { ShieldView } from '../shieldView.ts';
import { makePowerTextures } from '../powerArt.ts';
import { PowerView } from '../powerView.ts';
import { missingSprites } from '../loadReport.ts';
import { DeathBeat } from '../deathBeat.ts';
import { GuideView } from '../guideView.ts';
import { WallGlow } from '../wallGlow.ts';
import type { CueKind } from '../../shared/snake/cues.ts';
import { SmartHints } from '../smartHints.ts';
import { TutorialRun } from '../tutorialRun.ts';
import { mountPauseButton, setPauseButtonVisible } from '../ui/pause.ts';
import { feedLine } from '../../shared/snake/feed.ts';
import { clockCues } from '../../shared/soundRules.ts';
import { sound } from '../sound.ts';
import { mountSoundToggle } from '../ui/soundToggle.ts';
import { EmoteView } from '../emoteView.ts';
import { LiveNet } from '../liveNet.ts';
import { LIVE } from '../../shared/live.ts';
import { mountEmoteButton, setEmoteButtonVisible, setEmoteCooldown } from '../ui/emoteButton.ts';
import { Social, splashExtras } from '../social.ts';
import { makeSkinTextures } from '../skinArt.ts';
import { LivesView } from '../ui/lives.ts';
import { KillFeed } from '../ui/killFeed.ts';
import { showDraft } from '../ui/draft.ts';
import { getMode } from '../mode.ts';
import { showTitle } from '../ui/titleScreen.ts';
import { clearBanners, clearOverlay, showModifierBanner, showRoundBanner } from '../ui/overlay.ts';
import { showRespawnCard } from '../ui/respawnCard.ts';
import { showResults } from '../ui/results.ts';
import { newPlayerEase } from '../../shared/snake/newPlayer.ts';
import { api, friendLink, publicLink } from '../api.ts';
import { modeLabel } from '../friend.ts';
import type { FriendMatch } from '../friend.ts';
import { endFriendMatch } from '../friendEnd.ts';
import { FriendView } from '../friendView.ts';
import { toast } from '../ui/dom.ts';
import { openFriend } from '../ui/friendPopover.ts';
import { maybePickRule } from '../ui/rulePick.ts';
import type { FriendHandlers } from '../ui/friendPopover.ts';

const ALL_CUES: readonly CueKind[] = ['lunge', 'snip'];
type Mode = 'attract' | 'tutorial' | 'playing' | 'ghost' | 'dead' | 'results';

/** The arena: always running with bots behind the splash, then your round. Sim is shared; this only draws and steers. */
export class Arena extends Phaser.Scene {
  private world!: World;
  private mode: Mode = 'attract';
  /** The game mode of the round in progress (or just finished). */
  private roundMode: GameMode = 'team';
  private acc = 0;
  private camX = 0;
  private camY = 0;
  private zoom = 1;
  private deadFor = 0;
  private forced = 0;
  private visTime = 0;
  private pauseGate!: PauseGate;
  private slowLeft = 0;
  private kick = 0;
  private lastDeath = { by: null as string | null };
  private spaceDown = false;
  /** Space may respawn: it was not held when the card came up, or it has been let go since. */
  private spaceArmed = false;
  private deathFx!: DeathFx;
  private signatures!: SignatureView;
  private ghostView!: GhostView;
  private arenaView!: ArenaView;
  private orbView!: OrbView;
  private snakeView!: SnakeView;
  /** Living snakes: eyes that look around, meals that travel down the body. */
  private readonly life = new LifeView();
  private wake!: WakeView;
  private guide!: GuideView;
  private cues!: CueView;
  private shieldView!: ShieldView;
  private powerView!: PowerView;
  private readonly beat = new DeathBeat();
  private readonly wallGlow = new WallGlow();
  private smart!: SmartHints;
  private tutorial: TutorialRun | null = null;
  /** The intro was started from the ? button: it ends back at the title, not in a round. */
  private tutorialReplay = false;
  private dailyLoad: Promise<void> = Promise.resolve();
  private hud!: Hud;
  private hint!: BoostHint;
  private lungeHint!: LungeHint;
  private hotHint!: HotZoneHint;
  private freeze = 0;
  private championShown = false;
  private modBanner: { fade: () => void } | null = null;
  private bannerAge = 0;
  private readonly feed = new KillFeed();
  private readonly lives = new LivesView();
  private social!: Social;
  private net!: LiveNet;
  /** The friend match this round belongs to (null: an ordinary round). */
  private friend: FriendMatch | null = null;
  private friendView!: FriendView;
  private emotes!: EmoteView;
  private lastEmote = -Infinity;
  private lastClock = 0;
  private readonly recorder = new PathRecorder();
  private readonly daily = new DailyState();
  private controls!: Controls;
  private rounds = 0;
  private name = playerName();
  private perf = { sim: 0, draw: 0, frames: 0 };

  constructor() {
    super('Arena');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(num('backdrop'));
    this.arenaView = new ArenaView(this);
    this.orbView = new OrbView(this);
    makeSkinTextures(this);
    makePowerTextures(this);
    this.snakeView = new SnakeView(this, this.life);
    this.wake = new WakeView(this);
    this.guide = new GuideView(this);
    this.cues = new CueView(this);
    this.shieldView = new ShieldView(this);
    this.powerView = new PowerView(this);
    this.friendView = new FriendView(this);
    this.smart = new SmartHints(this, this.guide);
    sound.attach();
    mountSoundToggle();
    this.emotes = new EmoteView(this);
    mountEmoteButton((i) => this.emote(i));
    this.net = new LiveNet({
      onEmote: (s, i) => {
        console.info(`[live] emote ${i} from ${s.name}`);
        this.emotes.show(s.id, i);
      },
      onLunge: (s) => {
        this.deathFx.shards(s.x, s.y, false);
        this.signatures.lunge(s);
      },
      // In a friend match, say so when live play drops instead of quietly carrying on alone.
      onLost: () => {
        if (this.friend && this.mode !== 'results' && this.mode !== 'attract') toast('Live connection lost', false, 'fr-lost');
      },
    });
    this.social = new Social(this, (head, blurb) => showRoundBanner(head, blurb, true));
    this.deathFx = new DeathFx(this);
    this.signatures = new SignatureView(this);
    this.ghostView = new GhostView(this);
    this.hud = new Hud(this);
    this.hint = new BoostHint(this);
    this.lungeHint = new LungeHint(this);
    this.hotHint = new HotZoneHint(this);
    this.controls = new Controls(this);
    mountPauseButton(() => this.pauseGate.pause());
    this.pauseGate = new PauseGate({
      canPause: () => this.mode === 'playing' || this.mode === 'ghost' || this.mode === 'dead',
      onPaused: () => {
        this.controls.clear();
        this.tweens.pauseAll();
        sound.setPaused(true);
      },
      onResumed: () => {
        this.tweens.resumeAll();
        sound.setPaused(false);
        const me = this.me();
        if (me?.alive) grantProtection(this.world, me, TUNING.pause.resumeProtectSeconds);
      },
      onLeave: () => {
        this.tweens.resumeAll();
        sound.setPaused(false);
        this.leaveRound();
      },
    });
    this.input.addPointer(2);
    const onKey = (e: KeyboardEvent): void => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'Space') this.spaceDown = true;
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (digit?.[1] && !e.repeat) this.emote(Number(digit[1]) - 1);
      // A key that is held (auto-repeat) never respawns: Space is also the boost key, so it must be pressed afresh.
      if (this.mode !== 'dead' || this.pauseGate.frozen || e.repeat || this.deadFor <= TUNING.card.keyGraceSeconds) return;
      if (e.code === 'Enter' || (e.code === 'Space' && this.spaceArmed)) this.respawn();
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      if (e.code !== 'Space') return;
      this.spaceDown = false;
      // Space came up since the card appeared: the next press is a deliberate one.
      if (this.mode === 'dead') this.spaceArmed = true;
    };
    const onBlur = (): void => {
      this.spaceDown = false;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      this.pauseGate.destroy();
    });
    this.newRound(false);
    this.dailyLoad = this.daily.load();
    void this.dailyLoad.then(async () => {
      await this.daily.refreshGhosts();
      // The server told us the day number: refresh the splash if it is still up.
      if (this.mode === 'attract') this.newRound(false);
      // Yesterday's #1: pick tomorrow's rule (once a day).
      if (this.mode === 'attract') maybePickRule(this.daily.day, this.daily.pickRule);
    });
  }

  /** Start a fresh round: with you in it, or just bots behind the splash. `friend`: a friend match (its own live room). */
  private newRound(withPlayer: boolean, friend: FriendMatch | null = null): void {
    this.friend = withPlayer ? friend : null;
    this.rounds++;
    this.lastClock = 0;
    this.emotes.clear();
    this.net.stop();
    this.championShown = false;
    this.feed.clear();
    this.signatures.clear();
    this.world = createWorld(((Date.now() >>> 0) ^ (this.rounds * 2654435761)) >>> 0);
    if (ROUND_OVERRIDE > 0) this.world.mods.roundSeconds = ROUND_OVERRIDE;
    this.world.mods = modsFor(this.daily.modifier, this.world.mods);
    this.roundMode = getMode();
    // Team badges and colours exist only in a Team War round (not Solo Rush, not behind the title screen).
    this.world.teamWar = withPlayer && !this.friend && this.roundMode === 'team';
    this.world.coop = this.friend?.mode === 'coop';
    // New players get softer bots for their first rounds, silently (TUNING.newPlayer).
    this.world.botEase = withPlayer ? newPlayerEase(this.daily.roundsPlayed) : 0;
    // Board rounds bring the Daily Raid Boss (yesterday's champion), from a player's second round on.
    const raid = withPlayer && !this.friend;
    populate(this.world, withPlayer ? `u/${this.name}` : null, raid ? withRaidBoss(this.daily.ghosts, this.daily.champion, this.daily.roundsPlayed) : this.daily.ghosts);
    this.life.clear();
    const mine = this.me();
    if (mine && START_AT) {
      mine.x = START_AT.x;
      mine.y = START_AT.y;
      mine.trail = new Trail(START_AT.x, START_AT.y, mine.angle, lengthFor(mine.mass));
      refreshBody(mine);
    }
    if (mine) {
      // Your team, skin and yesterday's-winner badge are what other players see on you.
      if (this.daily.team && this.world.teamWar) mine.team = this.daily.team;
      mine.skin = this.daily.equipped;
      if (this.daily.winnerBadge) mine.winner = true;
    }
    this.social.reset();
    this.smart.newRound();
    // Other Redditors join in the background; if that fails the arena just keeps its bots and ghosts.
    if (withPlayer) this.net.start(this.world, this.friend ? friendLink(this.friend.code) : publicLink, this.friend?.friend ?? null);
    this.recorder.reset();
    this.record();
    this.acc = 0;
    // Start the camera on the player, so it does not glide in from the middle of the arena under the banner.
    const first = this.me() ?? this.world.snakes[0];
    if (first) {
      this.camX = first.x;
      this.camY = first.y;
    }
    if (withPlayer) {
      this.mode = 'playing';
      clearOverlay();
      // A friend match is never a board round: no round is opened on the server for it.
      if (!this.friend) this.daily.roundStarted();
      this.modBanner = showModifierBanner(this.friend ? `FRIEND MATCH \u00b7 ${modeLabel(this.friend.mode).toUpperCase()} \u00b7 with u/${this.friend.friend.n}` : this.daily.bannerText());
      this.bannerAge = 0;
      this.controls.resetActivity();
    } else {
      this.mode = 'attract';
      this.paintSplash();
    }
  }

  /** The title screen. Redrawn when something on it changes (team picked, server answered). */
  private paintSplash(): void {
    this.daily.markGhostKillsShown();
    showTitle(this.name, () => void this.startRound(), {
      headline: this.daily.headline(),
      mission: this.daily.mission.text,
      missionDone: this.daily.missionDone,
      board: this.daily.board,
      team: this.daily.team,
      teams: this.daily.teams,
      extras: splashExtras(this.daily),
      onHelp: () => this.startTutorial(true),
      onFriend: () => openFriend(this.friendHandlers()),
    });
  }
  /** What the friend popover does when a match starts, or when you choose Play solo there. */
  private friendHandlers(): FriendHandlers {
    return { onStart: (m) => this.newRound(true, m), onSolo: () => void this.startRound() };
  }

  /** PLAY. The first Team War round of the day drafts you (the server picks, a slow server never holds up the game); Solo Rush drafts no one. */
  private async startRound(): Promise<void> {
    if (getMode() === 'team' && !this.daily.team) {
      const team = await Promise.race([this.daily.chooseTeam(null), new Promise<null>((r) => window.setTimeout(() => r(null), 1500))]);
      if (team) await showDraft(team);
    }
    // Anyone who has never finished a round gets the guided intro first (the server's word; the browser's if it cannot say).
    if (!this.daily.loaded) await Promise.race([this.dailyLoad, new Promise((r) => window.setTimeout(r, 1200))]);
    if (TUTORIAL_FORCED || this.daily.needsTutorial()) this.startTutorial(false);
    else this.newRound(true);
  }
  /** The guided intro: a small calm arena, four lessons, READY? and 3-2-1, then the real round (or the title, for a replay). */
  private startTutorial(replay: boolean): void {
    this.tutorial?.destroy();
    this.tutorialReplay = replay;
    this.rounds++;
    this.lastClock = 0;
    this.emotes.clear();
    this.net.stop();
    this.feed.clear();
    this.world = createTutorialWorld(((Date.now() >>> 0) ^ (this.rounds * 2654435761)) >>> 0);
    const me = this.me();
    if (me) {
      me.skin = this.daily.equipped;
      this.camX = me.x;
      this.camY = me.y;
    }
    this.social.reset();
    this.smart.newRound();
    this.recorder.reset();
    this.modBanner = null;
    this.mode = 'tutorial';
    clearOverlay();
    this.controls.resetActivity();
    this.tutorial = new TutorialRun(this, this.world, this.guide, (skipped) => this.endTutorial(skipped), TUTORIAL_START);
  }
  /** Finished or skipped: it is remembered either way. */
  private endTutorial(skipped: boolean): void {
    console.info(`[tutorial] ${skipped ? 'skipped' : 'finished'}`);
    this.tutorial?.destroy();
    this.tutorial = null;
    this.daily.finishTutorial();
    if (this.tutorialReplay) this.goHome();
    else this.newRound(true);
  }
  /** Home from the pause menu: the round counts as if it ended (the score is submitted), then the title screen returns. */
  private leaveRound(): void {
    const me = this.me();
    if (this.friend) {
      // Leaving a friend match: nothing is submitted anywhere; your friend's game goes on with bots.
      void api.friendLeave(this.friend.code).catch(() => undefined);
      this.friend = null;
    } else if (me && this.mode !== 'attract' && this.mode !== 'results') {
      const stats = this.statsOf(me, false);
      const path = this.recorder.encode();
      void this.daily.submit(stats, path, false, this.roundMode).then(() => this.repaintTitle());
    }
    this.goHome();
  }
  /** Stop everything a round runs (live relay, sounds, banner, touch input) and show the title screen over a fresh attract arena. */
  private goHome(): void {
    this.net.stop();
    sound.setBoosting(false);
    this.controls.clear();
    this.modBanner = null;
    this.newRound(false);
  }
  /** The server answered after we went home: refresh the title (best score, board) unless a popup is open on it. */
  private repaintTitle(): void {
    if (this.mode === 'attract' && !document.querySelector('.skin-modal')) this.paintSplash();
  }
  /** Sounds for the round clock: a pulse at 1:00 and 2:00 into the round, a tick each second of the last 10. */
  private cueClock(): void {
    const t = this.world.round.t;
    if (this.mode === 'playing' || this.mode === 'ghost' || this.mode === 'dead') {
      for (const cue of clockCues(this.lastClock, t, this.world.mods.roundSeconds)) {
        if (cue === 'pulse') sound.pulse();
        else sound.tick();
      }
    }
    this.lastClock = t;
  }

  /** A quick reaction (keys 1 to 4, or the corner button on phones): one every 2 seconds, shown to live players too. */
  private emote(index: number): void {
    const me = this.me();
    const inPlay = this.mode === 'playing' || this.mode === 'ghost' || this.mode === 'dead';
    const now = performance.now();
    if (!me || !inPlay || this.pauseGate.frozen || now - this.lastEmote < LIVE.emoteGapSeconds * 1000) return;
    this.lastEmote = now;
    this.emotes.show(me.id, index);
    this.net.send({ t: 'e', i: index });
    setEmoteCooldown(true);
    window.setTimeout(() => setEmoteCooldown(false), LIVE.emoteGapSeconds * 1000);
  }

  private respawn(): void {
    if (this.mode !== 'dead') return;
    respawnPlayer(this.world);
    this.hint.reset();
    this.lungeHint.reset();
    this.mode = 'playing';
    clearOverlay();
  }

  private me(): Snake | undefined {
    return getSnake(this.world, this.world.playerId);
  }

  private leader(): Snake | undefined {
    let best: Snake | undefined;
    for (const s of this.world.snakes) if (s.alive && (!best || s.mass > best.mass)) best = s;
    return best;
  }

  private onEvents(): void {
    const w = this.world;
    for (const e of drainEvents(w)) {
      this.tutorial?.feed(e);
      if (this.mode !== 'attract') this.signatures.onEvent(w, e);
      const line = this.mode === 'attract' || this.mode === 'tutorial' || this.mode === 'results' ? null : feedLine(w, e);
      if (line) this.feed.push(line);
      if (e.kind === 'death') {
        if (this.mode !== 'attract' && this.mode !== 'tutorial') this.social.onDeath(w, e.snakeId, e.killerId);
        const s = getSnake(w, e.snakeId);
        const isMe = e.snakeId === w.playerId && this.mode === 'playing';
        // Hit-stop: the screen holds still for a beat when you take a snake down (longer for the Raid Boss).
        if (e.killerId === w.playerId && !isMe && this.mode === 'playing') {
          const boss = s ? isRaidBoss(s) : false;
          this.freeze = Math.max(this.freeze, boss ? TUNING.life.hitStopBoss : TUNING.life.hitStopKill);
          if (boss && s) showRoundBanner('RAID BOSS DOWN', `${s.name} · ${TUNING.raidBoss.lootMul}× LOOT`, true);
        }
        // A lunge that lands on a head: the cue ring flashes there.
        if (e.killerId === w.playerId && e.cause === 'head' && (this.mode === 'playing' || this.mode === 'tutorial')) this.cues.flash(e.x, e.y, 28);
        if (s && this.mode !== 'attract') this.deathFx.burst(e.x, e.y, snakeColor(s.colorIndex), isMe);
        if (isMe) {
          this.onPlayerDeath(e.killerId, e.x, e.y);
          const me = this.me();
          if (me) this.net.sendDeath(w, me, e.killerId);
        }
      } else if (e.kind === 'eat') {
        sound.orb();
        this.life.eat(w, e.snakeId, e.v);
      } else if (e.kind === 'lunge') {
        if (e.snakeId === w.playerId) {
          this.net.send({ t: 'l' });
          sound.lunge();
        }
      } else if (e.kind === 'snip') {
        // Your bite landed: the cue ring flashes on the tail you cut.
        if (e.snakeId === w.playerId) {
          const v = getSnake(w, e.victimId);
          this.cues.flash(v?.segs[(v.segCount - 1) * 2] ?? e.x, v?.segs[(v.segCount - 1) * 2 + 1] ?? e.y, 16);
        }
        // You bit a live player's tail: tell them, so they lose it on their screen too.
        const bitten = e.snakeId === w.playerId ? getSnake(w, e.victimId)?.live?.pid : undefined;
        if (bitten) this.net.send({ t: 'n', to: bitten });
        if (this.mode !== 'attract' && this.deathFx.snip(w, e, this.zoom)) {
          this.freeze = TUNING.snip.freezeSeconds;
          sound.snip();
        }
      } else if (e.kind === 'revive') {
        this.mode = 'playing';
        this.kick = 1;
        const me = this.me();
        if (me) this.deathFx.burst(e.x, e.y, snakeColor(me.colorIndex), true);
        // Reclaimed in time: the life is kept.
        this.lives.saved();
        sound.lifeSaved();
        this.deathFx.floatText(e.x, e.y - 34, 'LIFE SAVED!', css(ROLE.good), this.zoom);
      } else if (e.kind === 'reclaim-failed') {
        // That cost a life. With none left your round is over.
        sound.lifeLost(true);
        if (e.lives <= 0) this.endRound();
        else this.showCard();
      } else if (e.kind === 'shield-up') {
        sound.shieldUp();
      } else if (e.kind === 'shield-down') {
        sound.shieldDown();
        // Pop with a particle burst on expiry: big for you, small for everyone else.
        if (this.mode !== 'attract') this.deathFx.burst(e.x, e.y, 'phase', e.snakeId === w.playerId);
      } else if (e.kind === 'shield-bounce') {
        if (this.mode !== 'attract') this.shieldView.ripple(e.x, e.y);
        if (e.snakeId === w.playerId) sound.bounce();
      } else if (e.kind === 'second-wind') {
        // A gold and cyan flash where you are, the callout above you, and a short lift.
        this.deathFx.burst(e.x, e.y, 'gold', true);
        this.deathFx.burst(e.x, e.y, 'phase', false);
        const lives = `${e.lives} ${e.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`;
        // Sized to fit a narrow phone across, and kept inside the view.
        const size = Math.min(26, Math.floor(this.scale.width / 17));
        this.deathFx.floatText(e.x, e.y - 44 / this.zoom, `SECOND WIND \u00b7 ${lives}`, css('gold'), this.zoom, 1500, size, this.cameras.main.worldView);
        sound.secondWind();
      } else if (e.kind === 'power-up') {
        if (e.power === 'magnet') sound.magnetOn();
        else sound.bladeOn();
      } else if (e.kind === 'power-down') {
        if (e.power === 'magnet') sound.magnetOff();
        else sound.bladeOff();
      }
    }
  }

  private onPlayerDeath(killerId: number | null, x: number, y: number): void {
    const killer = getSnake(this.world, killerId);
    this.lastDeath = { by: killer ? (killer.kind === 'player' ? 'yourself' : killer.name) : null };
    this.slowLeft = TUNING.death.slowMoSeconds;
    // Your ghost starts: a low drop.
    sound.lifeLost();
    if (this.world.ghost) {
      this.mode = 'ghost';
      // The beat: slow motion on the crash first. The ghost waits, and its timer has not started, until it is over.
      this.world.ghost.hold = true;
      this.world.ghost.left = TUNING.reclaim.seconds;
      this.beat.start(x, y, killerId);
    }
    // Death and revive can land in one batch on a slow frame: then you are already back, and there is nothing to respawn.
    else if (!this.me()?.alive) this.showCard();
  }

  private showCard(): void {
    this.mode = 'dead';
    this.deadFor = 0;
    // Space held from before (the boost key) must not respawn: it only counts once it has been let go and pressed again.
    this.spaceArmed = !this.spaceDown;
    showRespawnCard({ by: this.lastDeath.by, lives: this.world.lives }, () => this.respawn());
  }
  /** The modifier banner fades once you start moving (after a moment to read it), or after 2 s at the latest. */
  private updateBanner(real: number): void {
    if (!this.modBanner || this.pauseGate.frozen) return;
    this.bannerAge += real;
    if ((this.controls.moved && this.bannerAge > 1) || this.bannerAge > 2) {
      this.modBanner.fade();
      this.modBanner = null;
    }
  }

  /** One sample of your path, ten a second, for your ghost to replay tomorrow. */
  private record(): void {
    if (this.mode === 'attract' || this.mode === 'results' || this.mode === 'tutorial') return;
    const me = this.me();
    this.recorder.tick(this.world.tick, me?.alive ? { x: me.x, y: me.y, mass: me.mass } : null);
  }

  /** Say who yesterday's champion is the first time their snake comes into view. */
  private announceChampion(view: Phaser.Geom.Rectangle): void {
    const name = this.daily.champion ? `u/${this.daily.champion}` : this.daily.champion;
    this.snakeView.championName = name;
    // Wait for the day's rule banner to go, so the two never sit on top of each other.
    if (this.championShown || !name || this.mode !== 'playing' || this.modBanner) return;
    const s = this.world.snakes.find((o) => o.name === name && o.alive && o.kind !== 'player');
    if (!s || !view.contains(s.x, s.y)) return;
    this.championShown = true;
    if (isRaidBoss(s)) showRoundBanner("TODAY'S RAID BOSS", `${name} · TAKE THEM DOWN FOR ${TUNING.raidBoss.lootMul}× LOOT`, true);
    else showRoundBanner("YESTERDAY'S CHAMPION", name, true);
  }

  private statsOf(me: Snake, survived: boolean): RoundStats {
    return { peak: me.peak, kills: me.kills, snips: me.snips, survived, lives: this.world.lives, bounty: this.social.bountyKills, revenge: this.social.revengeKills, rival: this.social.rivalKills, activeSeconds: this.world.round.t };
  }

  /** Show mission progress, and celebrate the moment it is met. */
  private trackMission(me: Snake | undefined): void {
    if (!me || this.mode === 'attract' || this.mode === 'results' || this.mode === 'tutorial' || this.friend) return;
    const stats = this.statsOf(me, false);
    if (this.daily.check(stats)) this.celebrate(me);
    this.hud.setMission(this.daily.label(stats), this.daily.missionDone);
  }

  /** Skins earned since the last results screen (from the round and from the mission), each announced once. */
  private takeNewSkins(): SkinId[] {
    const out = [...new Set(this.daily.pendingSkins)];
    this.daily.pendingSkins = [];
    return out;
  }

  private celebrate(me: Snake): void {
    showRoundBanner('MISSION COMPLETE', this.daily.mission.text);
    this.deathFx.burst(me.x, me.y, 'gold', true);
  }

  private endRound(): void {
    const me = this.me();
    if (this.mode === 'attract' || !me) {
      this.newRound(false);
      return;
    }
    if (this.friend) return this.endFriendRound(me);
    // Survive-style goals are judged at the final whistle: still alive when the clock ran out.
    if (this.world.round.over && this.daily.check(this.statsOf(me, me.alive))) this.celebrate(me);
    this.mode = 'results';
    // The results card owns the screen: no ticker, banners or clock behind it.
    this.feed.clear();
    this.modBanner = null;
    clearBanners();
    this.net.stop();
    const survived = this.world.round.over && me.alive;
    const stats = this.statsOf(me, survived);
    const extra = bonusPoints(stats);
    const teamWar = this.roundMode === 'team';
    const underdog = teamWar && isUnderdog(this.daily.team, this.daily.teams);
    const raw = roundScore(me.peak, me.kills, me.snips, this.world.mods.snipPoints) + extra;
    const place = standing(this.world.snakes, me, this.world.mods.snipPoints, extra);
    // Winning means finishing first in a round that ran its full three minutes.
    const won = this.world.round.over && place.rank === 1;
    const setBoard = showResults(
      {
        mission: { text: this.daily.mission.text, done: this.daily.missionDone },
        ...place,
        peak: me.peak,
        kills: me.kills,
        snips: me.snips,
        lives: this.world.lives,
        survivor: survivorBonus(survived, this.world.lives),
        bounty: stats.bounty,
        revenge: stats.revenge,
        score: teamWar ? teamWarScore(raw, underdog) : raw,
        mode: this.roundMode,
        underdog,
        activeSeconds: this.world.round.t,
      },
      () => this.newRound(true),
      () => this.goHome(),
    );
    void this.daily.submit(stats, this.recorder.encode(), won, this.roundMode).then((r) => {
      if (this.mode === 'attract') return this.repaintTitle();
      if (this.mode !== 'results') return;
      setBoard(r?.board ?? this.daily.board, r?.accepted === false ? r.reason : r ? '' : 'Could not reach the board.', {
        teams: this.daily.teams,
        team: this.daily.team,
        teamAdded: r?.teamAdded ?? 0,
        score: r?.accepted ? r.score : null,
        newSkins: this.takeNewSkins(),
        posted: this.daily.posted,
        canPost: !this.daily.posted && r?.accepted === true,
        onPost: () => this.daily.postRun(),
      });
    });
  }

  /** 0:00 in a friend match: the summary instead of the results card; nothing goes to the board, teams or missions. */
  private endFriendRound(me: Snake): void {
    const m = this.friend;
    if (!m) return;
    this.mode = 'results';
    this.feed.clear();
    this.modBanner = null;
    clearBanners();
    this.net.stop();
    const stats = this.statsOf(me, this.world.round.over && me.alive);
    const score = roundScore(me.peak, me.kills, me.snips, this.world.mods.snipPoints) + bonusPoints(stats);
    endFriendMatch(m, score, {
      // Rematch: the title screen behind, the room's lobby on top (same room, same code).
      lobby: (s) => {
        this.goHome();
        openFriend(this.friendHandlers(), s);
      },
      solo: () => {
        this.goHome();
        void this.startRound();
      },
      home: () => this.goHome(),
    });
  }

  override update(_time: number, delta: number): void {
    const t0 = PERF ? performance.now() : 0;
    const real = Math.min(delta, 100) / 1000;
    this.pauseGate.tick(real);
    this.updateBanner(real);
    // While paused nothing advances: no sim, no slow-mo, no card countdown, no animation clock.
    const dt = this.pauseGate.frozen ? 0 : real;
    if (dt === 0 && this.pauseGate.frozen) {
      this.net.update(this.world, this.me(), real);
      this.draw(0);
      return;
    }
    if (DIE_AFTER > 0 && this.mode === 'playing') {
      const me = this.me();
      if (me && this.forced < DIES && this.world.round.t - me.spawnedAt > DIE_AFTER) {
        this.forced++;
        me.x = this.world.round.wallR + 60;
      }
    }
    let scale = 1;
    if (this.slowLeft > 0) {
      this.slowLeft = Math.max(0, this.slowLeft - dt);
      if (this.slowLeft === 0 && this.world.ghost) this.world.ghost.hold = false;
      const k = 1 - this.slowLeft / TUNING.death.slowMoSeconds;
      scale = TUNING.death.slowMoScale + (1 - TUNING.death.slowMoScale) * k * k;
    }
    this.kick = Math.max(0, this.kick - dt * 2.5);
    if (this.freeze > 0) this.freeze = Math.max(0, this.freeze - dt);
    if (this.mode !== 'results' && this.freeze === 0) {
      this.acc += dt * scale;
      while (this.acc >= DT) {
        this.acc -= DT;
        stepWorld(this.world, this.mode === 'playing' || this.mode === 'ghost' || this.mode === 'tutorial' ? this.controls.sample() : undefined);
        this.record();
        this.onEvents();
        if (this.world.round.over) break;
      }
    }
    this.tutorial?.tick(dt);
    this.net.update(this.world, this.me(), dt);
    this.cueClock();
    if (this.mode === 'dead') this.deadFor += dt;
    if (this.world.round.over && this.mode !== 'results') this.endRound();
    const t1 = PERF ? performance.now() : 0;
    this.draw(dt);
    if (PERF) this.profile(t1 - t0, performance.now() - t1);
  }

  private draw(dt: number): void {
    this.guide.clear();
    const me = this.me();
    const leader = this.leader();
    const g = this.world.ghost;
    const focus = g ?? (me?.alive ? me : (leader ?? me));
    const cam = this.cameras.main;
    const { width, height } = this.scale;
    // During the death beat the camera leans in on the crash (and a little toward the killer) instead of following the ghost.
    const beat = this.slowLeft > 0 && this.mode === 'ghost' ? this.beat.camera(this.world, this.slowLeft, this.zoom, width, height) : null;
    if (focus) {
      const k = 1 - Math.exp(-dt * (beat ? 14 : 9));
      this.camX += ((beat?.x ?? focus.x) - this.camX) * k;
      this.camY += ((beat?.y ?? focus.y) - this.camY) * k;
      this.zoom += (zoomFor(width, height, 'mass' in focus ? focus.mass : START_MASS) - this.zoom) * (1 - Math.exp(-dt * 3));
    }
    cam.setZoom(this.zoom * (beat?.zoomMul ?? 1) * (1 + 0.1 * this.kick * this.kick));
    // ?perf=1: let the headless checks read the camera, the beat and the ghost clock.
    if (PERF) Object.assign(window, { __vr: { floorTint: this.arenaView.floorTint(), hex: `${this.textures.get('hex').getSourceImage().width}x${this.textures.get('hex').getSourceImage().height}`, missing: missingSprites(), mode: this.mode, zoom: cam.zoom, slowLeft: this.slowLeft, ghostLeft: this.world.ghost?.left ?? null, hold: this.world.ghost?.hold ?? null, boss: this.world.snakes.filter(isRaidBoss).map((s) => ({ name: s.name, alive: s.alive, x: Math.round(s.x), y: Math.round(s.y), r: s.r })), rounds: this.daily.roundsPlayed, champion: this.daily.champion } });
    cam.centerOn(this.camX, this.camY);
    this.visTime += dt;
    const time = this.visTime;
    this.arenaView.setSplit(this.daily.teams);
    this.arenaView.update(this.world, time, cam.worldView, this.zoom);
    this.snakeView.showLabels = this.mode !== 'attract' && this.mode !== 'tutorial' && this.mode !== 'results';
    this.snakeView.calm = this.mode === 'attract';
    this.orbView.mine = g && me ? { id: me.id, tint: num(snakeColor(me.colorIndex)) } : null;
    const dark = this.world.mods.dark;
    this.snakeView.darkFrom = dark ? (this.world.ghost ?? (me?.alive ? me : null) ?? { x: this.camX, y: this.camY }) : null;
    this.orbView.lights = dark ? lightsOf(this.world) : null;
    this.orbView.update(this.world, cam.worldView, time);
    this.ghostView.update(g, me?.colorIndex ?? 0, time);
    this.announceChampion(cam.worldView);
    this.snakeView.dt = dt;
    this.snakeView.update(this.world, cam.worldView, this.zoom, leader && leader.mass > START_MASS + 4 && this.mode !== 'tutorial' ? leader.id : null);
    this.wake.update(this.world, cam.worldView, dt);
    this.signatures.darkFrom = this.snakeView.darkFrom;
    this.signatures.update(this.world, cam.worldView, dt);
    this.hud.setVisible(this.mode !== 'attract' && this.mode !== 'tutorial' && this.mode !== 'results');
    setPauseButtonVisible(this.mode === 'playing' || this.mode === 'ghost' || this.mode === 'dead');
    this.hud.update(this.world, me);
    this.trackMission(me);
    const inPlay = this.mode === 'playing' || this.mode === 'ghost' || this.mode === 'dead';
    this.lives.update(this.world.lives, inPlay, this.mode === 'ghost', me ? roundScore(me.peak, me.kills, me.snips, this.world.mods.snipPoints) : 0);
    const live = (this.mode === 'playing' || this.mode === 'tutorial') && me?.alive === true && !this.pauseGate.frozen;
    this.cues.update(this.world, me, this.tutorial ? this.tutorial.cueKinds() : ALL_CUES, this.zoom, dt, live);
    this.shieldView.update(this.world, time, this.zoom, dt, this.mode === 'playing' && !this.pauseGate.frozen);
    this.powerView.update(this.world, time, this.zoom, dt, this.mode === 'playing' && !this.pauseGate.frozen);
    this.friendView.update(this.world, me, cam.worldView, this.zoom, time, this.friend !== null && inPlay, this.world.coop);
    this.wallGlow.update(this.world, me, this.mode === 'playing' && !this.pauseGate.frozen, time);
    // On your last life the snake pulses red.
    this.snakeView.lastLifeId = this.world.lives === 1 && me?.alive ? me.id : null;
    this.hud.place(cam, width, height);
    this.hint.update(me, this.zoom, dt, this.mode === 'playing');
    this.lungeHint.update(me, this.zoom, dt, this.mode === 'playing');
    this.emotes.update(this.world, this.zoom, dt);
    sound.setBoosting((this.mode === 'playing' || this.mode === 'tutorial') && me?.alive === true && me.boosting && !this.pauseGate.frozen);
    setEmoteButtonVisible(inPlay);
    this.hotHint.update(this.world, me, this.zoom, dt, this.mode === 'playing');
    this.social.update(this.world, me, cam.worldView, this.zoom, time, this.mode !== 'attract' && this.mode !== 'results' && this.mode !== 'tutorial');
    this.tutorial?.draw(time, this.zoom, cam.worldView);
    this.smart.update(this.world, me, dt, (this.mode === 'playing' || this.mode === 'ghost') && !this.pauseGate.frozen, cam.worldView, this.zoom, time);
    this.controls.setLungeReady(me ? 1 - me.lungeCd / 3.5 : 1);
    this.controls.draw(this.mode === 'playing' || this.mode === 'ghost' || this.mode === 'tutorial', cam, me?.alive ? me : undefined);
  }
  private profile(sim: number, draw: number): void {
    const p = this.perf;
    p.sim += sim;
    p.draw += draw;
    if (++p.frames < 300) return;
    console.info(`[perf] sim ${(p.sim / p.frames).toFixed(2)}ms  draw ${(p.draw / p.frames).toFixed(2)}ms  snakes ${this.world.snakes.length}  orbs ${this.world.orbs.length}`);
    this.perf = { sim: 0, draw: 0, frames: 0 };
  }
}
