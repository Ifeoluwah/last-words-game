import { OrbCombo, VoiceLimiter } from '../shared/soundRules.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import { isMuted, onMuteChange } from './mute.ts';

const CFG = TUNING.sound;
const FLOOR = 0.0001;

/**
 * All the game's sound, made with the Web Audio API: no audio files. Everything goes through one master gain (the
 * volume in `TUNING.sound`) and a gentle compressor, at most `maxVoices` sounds play at once, and repeating sounds are
 * rate-limited, so nothing gets harsh. If audio is not available, every method quietly does nothing.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private readonly voices = new VoiceLimiter(CFG.maxVoices);
  private readonly orbs = new OrbCombo(CFG.orbPerSecond, CFG.orbComboSeconds, CFG.orbMaxSteps);
  private boost: { gain: GainNode; stop: () => void } | null = null;
  private paused = false;
  private hidden = document.hidden;

  /** Start listening for the first tap, click or key (browsers only allow audio after one). Call once. */
  attach(): void {
    const unlock = (): void => this.unlock();
    for (const type of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(type, unlock, { passive: true });
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden;
      this.sync();
    });
    onMuteChange(() => this.applyVolume());
  }

  /** Create the AudioContext on first use and resume it if the browser put it to sleep. */
  private unlock(): void {
    try {
      if (!this.ctx) {
        if (typeof window.AudioContext === 'undefined') return;
        const ctx = new window.AudioContext();
        const master = ctx.createGain();
        const squash = ctx.createDynamicsCompressor();
        squash.threshold.value = -18;
        squash.ratio.value = 4;
        master.connect(squash);
        squash.connect(ctx.destination);
        this.ctx = ctx;
        this.master = master;
        this.noise = this.makeNoise(ctx);
        this.applyVolume();
      }
      this.sync();
    } catch {
      this.ctx = null;
    }
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private applyVolume(): void {
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(isMuted() ? 0 : CFG.volume, this.ctx.currentTime, 0.02);
  }

  /** Audio runs only while the page is visible and the game is not paused. */
  private sync(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const wantRunning = !this.paused && !this.hidden;
    if (wantRunning && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    else if (!wantRunning && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
  }

  /** The game is paused (or resumed): silence everything while paused. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    this.sync();
  }

  private get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running' && !isMuted();
  }

  /** Run `build` with a gain node feeding the master, if a voice is free. */
  private voice(seconds: number, build: (ctx: AudioContext, out: GainNode, t0: number) => void): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.ready || !this.voices.claim(ctx.currentTime, seconds)) return;
    try {
      const out = ctx.createGain();
      out.connect(master);
      build(ctx, out, ctx.currentTime);
    } catch {
      // A failed sound is just a missing sound.
    }
  }

  private tone(ctx: AudioContext, out: AudioNode, type: OscillatorType, from: number, to: number, t0: number, seconds: number): OscillatorNode {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t0);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t0 + seconds);
    o.connect(out);
    o.start(t0);
    o.stop(t0 + seconds + 0.05);
    return o;
  }

  private hiss(ctx: AudioContext, out: AudioNode, t0: number, seconds: number, filter: BiquadFilterType, from: number, to: number): void {
    if (!this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(from, t0);
    f.frequency.exponentialRampToValueAtTime(to, t0 + seconds);
    src.connect(f);
    f.connect(out);
    src.start(t0);
    src.stop(t0 + seconds);
  }

  /** Shape a gain: quick attack, then a fall to silence. */
  private env(g: AudioParam, t0: number, peak: number, attack: number, total: number): void {
    g.setValueAtTime(FLOOR, t0);
    g.linearRampToValueAtTime(peak, t0 + attack);
    g.exponentialRampToValueAtTime(FLOOR, t0 + total);
  }

  /** Orb pickup: a short rising blip that climbs a little when pickups come quickly. */
  orb(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const step = this.orbs.pickup(ctx.currentTime);
    if (step === null) return;
    const k = 2 ** (step / 12);
    this.voice(0.1, (c, out, t0) => {
      this.env(out.gain, t0, 0.16, 0.005, 0.09);
      this.tone(c, out, 'triangle', 400 * k, 650 * k, t0, 0.09);
    });
  }

  /** Lunge: a punch of noise under a falling swoosh. */
  lunge(): void {
    this.voice(0.2, (c, out, t0) => {
      this.env(out.gain, t0, 0.28, 0.004, 0.18);
      this.tone(c, out, 'sine', 600, 150, t0, 0.18);
      this.hiss(c, out, t0, 0.15, 'bandpass', 1800, 400);
    });
  }

  /** Tail snip: a sharp burst of noise and a bright two-note chime. */
  snip(): void {
    this.voice(0.45, (c, out, t0) => {
      const burst = c.createGain();
      burst.connect(out);
      this.env(burst.gain, t0, 0.3, 0.002, 0.07);
      this.hiss(c, burst, t0, 0.07, 'highpass', 3000, 6000);
      const chime = c.createGain();
      chime.connect(out);
      this.env(chime.gain, t0 + 0.02, 0.16, 0.004, 0.42);
      this.tone(c, chime, 'sine', 880, 880, t0 + 0.02, 0.4);
      this.tone(c, chime, 'sine', 1320, 1320, t0 + 0.02, 0.4);
    });
  }

  /** A life lost, or your ghost starting: a low sub-bass drop. `soft` is the quieter echo when the reclaim fails. */
  lifeLost(soft = false): void {
    this.voice(0.45, (c, out, t0) => {
      this.env(out.gain, t0, soft ? 0.3 : 0.5, 0.01, 0.4);
      this.tone(c, out, 'sine', 180, 55, t0, 0.4);
    });
  }

  /** A life saved: three rising notes. */
  lifeSaved(): void {
    this.voice(0.5, (c, out, t0) => {
      [523, 659, 784].forEach((f, i) => {
        const g = c.createGain();
        g.connect(out);
        const at = t0 + i * 0.09;
        this.env(g.gain, at, 0.14, 0.01, 0.22);
        this.tone(c, g, 'triangle', f, f, at, 0.22);
      });
    });
  }

  /** A deep pulse for a change of act (1:00 and 2:00 into the round). */
  pulse(): void {
    this.voice(0.7, (c, out, t0) => {
      this.env(out.gain, t0, 0.4, 0.02, 0.6);
      this.tone(c, out, 'sine', 62, 48, t0, 0.6);
      this.tone(c, out, 'sine', 93, 72, t0, 0.5);
    });
  }

  /** A soft tick for each of the last 10 seconds. */
  tick(): void {
    this.voice(0.08, (c, out, t0) => {
      this.env(out.gain, t0, 0.08, 0.002, 0.05);
      this.tone(c, out, 'sine', 1100, 1100, t0, 0.05);
    });
  }

  /** Phase Shield picked up: a bright rising sweep. */
  shieldUp(): void {
    this.voice(0.35, (c, out, t0) => {
      this.env(out.gain, t0, 0.22, 0.01, 0.3);
      this.tone(c, out, 'sine', 420, 1100, t0, 0.28);
      this.tone(c, out, 'triangle', 630, 1650, t0, 0.22);
    });
  }

  /** Phase Shield ends: a soft falling sweep, quieter than the pickup. */
  shieldDown(): void {
    this.voice(0.3, (c, out, t0) => {
      this.env(out.gain, t0, 0.12, 0.008, 0.26);
      this.tone(c, out, 'sine', 700, 320, t0, 0.24);
    });
  }

  /** Second Wind: a quick bright two-note lift, like catching your breath. */
  secondWind(): void {
    this.voice(0.35, (c, out, t0) => {
      this.env(out.gain, t0, 0.2, 0.006, 0.36);
      this.tone(c, out, 'triangle', 520, 780, t0, 0.16);
      this.tone(c, out, 'sine', 780, 1170, t0 + 0.12, 0.24);
    });
  }

  /** Shielded wall bounce: a short, soft "boing" off the glass. */
  bounce(): void {
    this.voice(0.2, (c, out, t0) => {
      this.env(out.gain, t0, 0.12, 0.004, 0.16);
      this.tone(c, out, 'sine', 380, 760, t0, 0.14);
    });
  }

  /** Magnet on: a low hum that swells upward. Off: the same, falling away. */
  magnetOn(): void {
    this.voice(0.35, (c, out, t0) => {
      this.env(out.gain, t0, 0.18, 0.02, 0.3);
      this.tone(c, out, 'triangle', 160, 420, t0, 0.3);
      this.tone(c, out, 'sine', 320, 840, t0 + 0.04, 0.26);
    });
  }

  magnetOff(): void {
    this.voice(0.3, (c, out, t0) => {
      this.env(out.gain, t0, 0.1, 0.01, 0.24);
      this.tone(c, out, 'triangle', 420, 150, t0, 0.24);
    });
  }

  /** Apex Blade on: a bright metallic "shing". Off: a short dull clink. */
  bladeOn(): void {
    this.voice(0.3, (c, out, t0) => {
      this.env(out.gain, t0, 0.16, 0.003, 0.28);
      this.tone(c, out, 'sawtooth', 1400, 2600, t0, 0.12);
      this.tone(c, out, 'triangle', 2100, 2100, t0 + 0.05, 0.22);
    });
  }

  bladeOff(): void {
    this.voice(0.25, (c, out, t0) => {
      this.env(out.gain, t0, 0.1, 0.004, 0.16);
      this.tone(c, out, 'triangle', 900, 500, t0, 0.14);
    });
  }

  /** The boost hum: a low, filtered rush while you boost. Call every frame with whether you are boosting. */
  setBoosting(on: boolean): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noise) return;
    if (on && !this.boost && this.ready && this.voices.hold(ctx.currentTime)) {
      try {
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(FLOOR, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 0.15);
        gain.connect(master);
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        src.loop = true;
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = 240;
        src.connect(low);
        low.connect(gain);
        const hum = this.tone(ctx, gain, 'sine', 58, 58, ctx.currentTime, 3600);
        src.start();
        this.boost = {
          gain,
          stop: () => {
            src.stop();
            hum.stop();
            gain.disconnect();
          },
        };
      } catch {
        this.voices.release();
      }
    } else if (!on && this.boost) {
      const b = this.boost;
      this.boost = null;
      this.voices.release();
      try {
        b.gain.gain.cancelScheduledValues(ctx.currentTime);
        b.gain.gain.setValueAtTime(Math.max(b.gain.gain.value, FLOOR), ctx.currentTime);
        b.gain.gain.exponentialRampToValueAtTime(FLOOR, ctx.currentTime + 0.2);
        window.setTimeout(() => {
          try {
            b.stop();
          } catch {
            // Already stopped.
          }
        }, 260);
      } catch {
        // Nothing to clean up.
      }
    }
  }
}

export const sound = new SoundEngine();
