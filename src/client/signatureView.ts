import * as Phaser from 'phaser';
import { skinById } from '../shared/skins.ts';
import type { Burst, BurstKind, Signature, TrailKind } from '../shared/skins.ts';
import type { GameEvent, Snake, World } from '../shared/snake/types.ts';
import { FX, num } from '../shared/theme.ts';
import type { ThemeColor } from '../shared/theme.ts';
import { seen } from './darkView.ts';
import { MOBILE_FX } from './fx.ts';

/** One live particle. Velocity in world px per second; size multiplies the texture; `grow` is the size at the end. */
type Particle = {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  age: number;
  life: number;
  alpha: number;
  size: number;
  grow: number;
  /** Flicker on and off instead of fading smoothly (glitch, pixels). */
  steps: boolean;
  /** Stretch across x and y (1, 1 for most; a glitch bar is long and thin). */
  sx: number;
  sy: number;
};

type Spec = Omit<Particle, 'img' | 'age' | 'sx' | 'sy'> & { sx?: number; sy?: number };

const SIG = FX.signature;
const TEXTURE: Record<TrailKind | BurstKind | 'ripple', string> = {
  sparks: 'spark',
  flame: 'glow',
  mist: 'glow',
  ripple: 'ripple',
  fire: 'glow',
  ice: 'scale',
  neon: 'ripple',
  glitch: 'spark',
  pixels: 'spark',
  gold: 'spark',
};
/** Trails and ripples sit under the snakes; bursts above them. */
const UNDER = 4;
const OVER = 42;

/**
 * Skin signature effects: trails while boosting (or always), a ripple under the head, bursts on lunge, kill and death.
 * Cosmetic only. They show for the player, ghost snakes and live players wearing the skin, never for bots, and only
 * on screen. A fixed pool of images (FX.signature.pool, smaller on phones) keeps them cheap: when it is full, new
 * particles are simply skipped.
 */
export class SignatureView {
  private readonly free: Phaser.GameObjects.Image[] = [];
  private readonly live: Particle[] = [];
  private readonly emitDue = new Map<number, number>();
  private readonly rippleDue = new Map<number, number>();
  private readonly rate = MOBILE_FX ? SIG.mobileRate : 1;
  private time = 0;
  /** Lights Out: effects fade with distance from this point, like the snakes. */
  darkFrom: { x: number; y: number } | null = null;

  constructor(scene: Phaser.Scene) {
    const size = MOBILE_FX ? SIG.poolMobile : SIG.pool;
    for (let i = 0; i < size; i++) this.free.push(scene.add.image(0, 0, 'spark').setVisible(false));
  }

  /** Whose signature shows: anyone but bots, wearing a skin with one. */
  private signatureOf(s: Snake): Signature | null {
    if (s.kind === 'bot') return null;
    return skinById(s.skin).signature;
  }

  private spawn(x: number, y: number, texture: string, color: ThemeColor, depth: number, add: boolean, p: Spec): void {
    const img = this.free.pop();
    if (!img) return;
    const dim = this.darkFrom ? seen(this.darkFrom, x, y) : 1;
    if (dim < 0.05) {
      this.free.push(img);
      return;
    }
    const sx = p.sx ?? 1;
    const sy = p.sy ?? 1;
    img
      .setTexture(texture)
      .setPosition(x, y)
      .setTint(num(color))
      .setBlendMode(add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
      .setDepth(depth)
      .setRotation(texture === 'scale' ? Math.atan2(p.vy, p.vx) + Math.PI / 2 : 0)
      .setScale(p.size * sx, p.size * sy)
      .setAlpha(p.alpha * dim)
      .setVisible(true);
    this.live.push({ img, age: 0, ...p, sx, sy, alpha: p.alpha * dim });
  }

  private pick<T>(list: readonly T[]): T | undefined {
    return list[Math.floor(Math.random() * list.length)];
  }

  /**
   * One trail particle off the tail (where it shows: anywhere along the body it would be hidden under it), drifting a
   * little. Mist instead comes off a random point along the body, so the whole snake trails it.
   */
  private trailOne(s: Snake, kind: TrailKind, colors: readonly ThemeColor[]): void {
    const t = SIG.trail[kind];
    const color = this.pick(colors);
    if (!color) return;
    const a = Math.random() * Math.PI * 2;
    const i = kind === 'mist' ? Math.floor(Math.random() * s.segCount) : s.segCount - 1;
    const x = (s.segs[i * 2] ?? s.x) + (Math.random() - 0.5) * s.r;
    const y = (s.segs[i * 2 + 1] ?? s.y) + (Math.random() - 0.5) * s.r;
    const grow = kind === 'mist' ? t.size * 2 : kind === 'flame' ? t.size * 0.4 : t.size * 0.3;
    this.spawn(x, y, TEXTURE[kind], color, UNDER, kind !== 'mist', {
      vx: Math.cos(a) * t.drift,
      vy: Math.sin(a) * t.drift,
      life: t.life * (0.8 + Math.random() * 0.4),
      alpha: t.alpha,
      size: t.size * (kind === 'sparks' ? 1 : s.r / 10),
      grow: grow * (kind === 'sparks' ? 1 : s.r / 10),
      steps: false,
    });
  }

  /** A one-off burst at (x, y), sized to the snake. */
  burst(x: number, y: number, b: Burst, r: number): void {
    const k = SIG.burst[b.kind];
    const scale = Math.max(0.8, r / 10);
    const count = Math.max(4, Math.round(k.count * this.rate));
    if (b.kind === 'neon') {
      // A neon pulse: one big ring of grid dots spreading out, plus a few sparks.
      const color = b.colors[0];
      if (color) this.spawn(x, y, 'ripple', color, OVER, true, { vx: 0, vy: 0, life: k.life, alpha: k.alpha, size: 0.4 * scale, grow: k.size * scale * 1.8, steps: false });
    }
    for (let i = 0; i < count; i++) {
      const color = b.colors[i % b.colors.length];
      if (!color) continue;
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const v = k.speed * (0.5 + Math.random() * 0.7);
      if (b.kind === 'glitch') {
        // Glitch flicker: short horizontal bars jumping around the head for a moment.
        const ox = (Math.random() - 0.5) * r * 5;
        const oy = (Math.random() - 0.5) * r * 3;
        const size = k.size * scale;
        this.spawn(x + ox, y + oy, 'spark', color, OVER, true, { vx: 0, vy: 0, life: k.life * (0.6 + Math.random() * 0.6), alpha: k.alpha, size, grow: size, steps: true, sx: 3 + Math.random() * 4, sy: 0.6 });
        continue;
      }
      const size = b.kind === 'neon' ? 1.1 : k.size * (b.kind === 'fire' ? scale : 1);
      this.spawn(x, y, TEXTURE[b.kind === 'neon' ? 'gold' : b.kind], color, OVER, b.kind !== 'pixels', {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: k.life * (0.75 + Math.random() * 0.5),
        alpha: k.alpha,
        size,
        grow: b.kind === 'fire' ? size * 1.8 : size * 0.3,
        steps: b.kind === 'pixels',
      });
    }
  }

  /** A remote (live) player's lunge, which arrives as a message rather than a sim event. */
  lunge(s: Snake): void {
    const sig = this.signatureOf(s);
    if (sig?.lunge) this.burst(s.x, s.y, sig.lunge, s.r);
  }

  /** Sim events: lunges, kills (at the killer's head) and deaths (where the snake fell). */
  onEvent(w: World, e: GameEvent): void {
    if (e.kind === 'lunge') {
      const s = w.snakes.find((o) => o.id === e.snakeId);
      if (s) this.lunge(s);
    } else if (e.kind === 'death') {
      const dead = w.snakes.find((o) => o.id === e.snakeId);
      const deadSig = dead ? this.signatureOf(dead) : null;
      if (dead && deadSig?.death) this.burst(e.x, e.y, deadSig.death, dead.r);
      const killer = e.killerId === null ? undefined : w.snakes.find((o) => o.id === e.killerId);
      const killSig = killer ? this.signatureOf(killer) : null;
      if (killer?.alive && killSig?.kill) this.burst(killer.x, killer.y, killSig.kill, killer.r);
    }
  }

  /** Emit trails and ripples for snakes on screen, then move and fade every particle. Call once a frame. */
  update(w: World, view: Phaser.Geom.Rectangle, dt: number): void {
    this.time += dt;
    const margin = 120;
    for (const s of w.snakes) {
      if (!s.alive || s.x < view.x - margin || s.x > view.right + margin || s.y < view.y - margin || s.y > view.bottom + margin) continue;
      const sig = this.signatureOf(s);
      if (!sig) continue;
      const tr = sig.trail;
      if (tr && (tr.when === 'always' || s.boosting)) {
        const every = 1 / (SIG.trail[tr.kind].perSecond * this.rate);
        let due = this.emitDue.get(s.id) ?? this.time;
        // Catch up at most a few particles after a slow frame, never a flood.
        if (due < this.time - every * 3) due = this.time - every * 3;
        while (due <= this.time) {
          this.trailOne(s, tr.kind, tr.colors);
          due += every;
        }
        this.emitDue.set(s.id, due);
      }
      if (sig.ripple) {
        const due = this.rippleDue.get(s.id) ?? this.time;
        if (due <= this.time) {
          const rp = SIG.ripple;
          const k = s.r / 10;
          this.spawn(s.x, s.y, 'ripple', sig.ripple, UNDER, true, { vx: 0, vy: 0, life: rp.life, alpha: rp.alpha, size: rp.from * k, grow: rp.to * k, steps: false });
          this.rippleDue.set(s.id, this.time + rp.every);
        }
      }
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      if (!p) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.img.setVisible(false);
        this.free.push(p.img);
        this.live.splice(i, 1);
        continue;
      }
      const u = p.age / p.life;
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      p.vx *= 1 - 2.2 * dt;
      p.vy *= 1 - 2.2 * dt;
      const fade = p.steps ? (Math.floor(p.age * 24) % 2 === 0 ? 1 - u : 0.15) : 1 - u * u;
      p.img.setAlpha(p.alpha * fade);
      const size = p.size + (p.grow - p.size) * u;
      p.img.setScale(size * p.sx, size * p.sy);
    }
  }

  /** Drop everything (a new round). */
  clear(): void {
    for (const p of this.live) {
      p.img.setVisible(false);
      this.free.push(p.img);
    }
    this.live.length = 0;
    this.emitDue.clear();
    this.rippleDue.clear();
  }
}
