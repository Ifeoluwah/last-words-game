import * as Phaser from 'phaser';
import { FONT_FAMILY, FX, RAID, ROLE, css, num, snakeColor } from '../shared/theme.ts';
import type { LifeView } from './lifeView.ts';
import { isRaidBoss } from '../shared/snake/raid.ts';
import { MOBILE_FX } from './fx.ts';
import { HEAD_VISUAL } from '../shared/snake/constants.ts';
import { skinById } from '../shared/skins.ts';
import { TEAM_INFO } from '../shared/team.ts';
import type { Team } from '../shared/team.ts';
import { seen } from './darkView.ts';
import { tailStart } from '../shared/snake/hit.ts';
import { TUNING } from '../shared/snake/tuning.ts';
import type { Snake, World } from '../shared/snake/types.ts';
import { isProtected } from '../shared/snake/world.ts';

const SEG = 32; // texture size of 'seg'
const TAPER_SEGS = 12;
type Visual = {
  outline: Phaser.GameObjects.Image[];
  body: Phaser.GameObjects.Image[];
  used: number;
  head: Phaser.GameObjects.Image;
  eyes: Phaser.GameObjects.Image;
  pupils: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  /** The lit end of the fuse: a soft amber glow on the tail tip. */
  tip: Phaser.GameObjects.Image;
  /** A small near-white core inside the tip glow, so the weak spot is the brightest thing on the snake. */
  tipCore: Phaser.GameObjects.Image;
  /** Soft neon halos along the body. */
  halo: Phaser.GameObjects.Image[];
  /** Skin decoration: chevrons, wire cores, Gilded Fang's back scales. */
  deco: Phaser.GameObjects.Image[];
  /** Gilded Fang's two horns. (Crowns are only for the leader and yesterday's champion, drawn above everything.) */
  horns: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  /** The colour the label is set to, so it is only restyled when it changes. */
  labelColor: string;
  /** "LIVE": another player is steering this snake right now. */
  liveTag: Phaser.GameObjects.Text;
  /** The bright inner core of the ribbon. */
  core: Phaser.GameObjects.Image[];
  /** Team mark and medal drawn left of the name. */
  mark: Phaser.GameObjects.Image;
  medal: Phaser.GameObjects.Image;
};

/** Blend two 0xRRGGBB colours: 0 is `a`, 1 is `b`. */
const mix = (a: number, b: number, k: number): number => {
  const ch = (shift: number): number => Math.round(((a >> shift) & 255) * (1 - k) + ((b >> shift) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

const lighten = (hex: number, f: number): number => {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const m = (c: number): number => Math.round(c + (255 - c) * f);
  return (m(r) << 16) | (m(g) << 8) | m(b);
};

/**
 * Draws every snake from pools of images: a dark outline layer under a coloured body layer, so overlapping
 * snakes stay readable. Nothing here is simulated; it only reads the world.
 */
export class SnakeView {
  private readonly visuals = new Map<number, Visual>();
  private readonly crown: Phaser.GameObjects.Image;
  private readonly champCrown: Phaser.GameObjects.Image;
  private readonly champGlow: Phaser.GameObjects.Image;
  /** Name (as shown on the snake) of yesterday's champion, who wears the big gold crown. */
  championName: string | null = null;
  /** Your snake while you are on your last life: it pulses red. */
  lastLifeId: number | null = null;
  /** Lights Out: other snakes fade out with distance from this point (you). Their head glow still shows a little. */
  darkFrom: { x: number; y: number } | null = null;
  /** Names above snakes. Off behind the title screen, where they would show through the cards. */
  showLabels = true;
  /** Background snakes behind the title: tails taper smoothly to a point, glow, and leave a light trail. No fuse. */
  calm = false;
  /** Your team in a Team War round: teammates' names are drawn in the team colour. */
  private myTeam: Team | undefined;

  /** Seconds since the last frame, for the eyes' easing. */
  dt = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly life: LifeView,
  ) {
    this.crown = scene.add.image(0, 0, 'crown').setDepth(60).setVisible(false);
    this.champCrown = scene.add.image(0, 0, 'crown').setDepth(62).setVisible(false);
    this.champGlow = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(61).setTint(num(ROLE.good)).setVisible(false);
  }

  private create(s: Snake): Visual {
    const base = 10 + (s.id % 90) * 0.01;
    return {
      outline: [],
      body: [],
      used: 0,
      head: this.scene.add.image(0, 0, 'seg').setDepth(base + 0.006),
      eyes: this.scene.add.image(0, 0, 'eyes').setDepth(base + 0.007),
      pupils: this.scene.add.image(0, 0, 'pupils').setDepth(base + 0.0075),
      glow: this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(3),
      halo: [],
      deco: [],
      horns: this.scene.add.image(0, 0, 'horns').setDepth(base + 0.0058).setVisible(false),
      tipCore: this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(base + 0.009).setTint(lighten(num(ROLE.weak), 0.75)),
      tip: this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(base + 0.008).setTint(num(ROLE.weak)),
      liveTag: this.scene.add
        .text(0, 0, 'LIVE', { fontFamily: FONT_FAMILY, fontSize: '10px', color: css('lime'), stroke: css('ink'), strokeThickness: 3, fontStyle: 'bold' })
        .setOrigin(0.5, 1)
        .setDepth(61)
        .setVisible(false),
      labelColor: css('white'),
      core: [],
      mark: this.scene.add.image(0, 0, 'mark').setDepth(61).setVisible(false),
      medal: this.scene.add.image(0, 0, 'orb').setDepth(61).setTint(num('gold')).setVisible(false),
      label: this.scene.add
        .text(0, 0, s.name, { fontFamily: FONT_FAMILY, fontSize: '14px', color: css('white'), stroke: css('ink'), strokeThickness: 3 })
        .setOrigin(0.5, 1)
        .setDepth(61),
    };
  }

  /** The team mark (and the winner's medal) sit to the left of the name, in the team colour. */
  private drawMarks(s: Snake, v: Visual, zoom: number, show: boolean): void {
    const k = 1 / zoom;
    let x = s.x - (v.label.width / 2 + 9) * k;
    const y = s.y - s.r - 15 * k;
    if (show && s.team) {
      v.mark.setPosition(x, y).setScale((9 / 16) * k).setTint(num(TEAM_INFO[s.team].color)).setFlipY(s.team === 'down').setVisible(true);
      x -= 11 * k;
    } else v.mark.setVisible(false);
    if (show && s.winner) v.medal.setPosition(x, y).setScale(0.3 * k).setVisible(true);
    else v.medal.setVisible(false);
  }
  private hide(v: Visual): void {
    for (const c of v.core) c.setVisible(false);
    v.mark.setVisible(false);
    v.medal.setVisible(false);
    for (let i = 0; i < v.used; i++) {
      v.outline[i]?.setVisible(false);
      v.body[i]?.setVisible(false);
    }
    v.used = 0;
    v.head.setVisible(false);
    v.eyes.setVisible(false);
    v.pupils.setVisible(false);
    v.glow.setVisible(false);
    v.tip.setVisible(false);
    v.tipCore.setVisible(false);
    for (const h of v.halo) h.setVisible(false);
    for (const d of v.deco) d.setVisible(false);
    v.horns.setVisible(false);
    v.liveTag.setVisible(false);
    v.label.setVisible(false);
  }

  update(w: World, view: Phaser.Geom.Rectangle, zoom: number, leaderId: number | null): void {
    this.crown.setVisible(false);
    this.champCrown.setVisible(false);
    this.champGlow.setVisible(false);
    this.myTeam = w.teamWar && w.playerId !== null ? w.snakes.find((s) => s.id === w.playerId)?.team : undefined;
    for (const s of w.snakes) {
      let v = this.visuals.get(s.id);
      if (!v) {
        v = this.create(s);
        this.visuals.set(s.id, v);
      }
      if (!s.alive) {
        this.hide(v);
        continue;
      }
      this.draw(w, s, v, view, zoom);
      if (this.championName !== null && s.name === this.championName) {
        const y = s.y - s.r - 44 / zoom;
        this.champCrown.setVisible(true).setPosition(s.x, y).setScale(1.2 / zoom + 0.5);
        this.champGlow.setVisible(true).setPosition(s.x, y).setScale(1.6 / zoom).setAlpha(0.55);
      }
      if (s.id === leaderId) {
        this.crown.setVisible(true).setPosition(s.x, s.y - s.r - 36 / zoom).setScale(1 / zoom + 0.35);
      }
    }
    // Snakes of an earlier world (a smaller one, like the tutorial's) must not stay on screen.
    const present = new Set(w.snakes.map((s) => s.id));
    for (const [id, v] of this.visuals) if (!present.has(id)) this.hide(v);
  }

  private draw(w: World, s: Snake, v: Visual, view: Phaser.Geom.Rectangle, zoom: number): void {
    const skin = skinById(s.skin);
    // The Raid Boss wears molten gold over any skin.
    const boss = isRaidBoss(s);
    const custom = skin.id !== 'default' || boss;
    const color = boss ? num(RAID.head) : custom ? num(skin.body[0]) : num(snakeColor(s.colorIndex));
    const tailColor = boss ? num(RAID.tail) : custom ? num(skin.body[1]) : color;
    const haloColor = boss ? num(RAID.glow) : skin.glow ? num(skin.glow) : color;
    const base = 10 + (s.id % 90) * 0.01;
    const blink = isProtected(w, s) && Math.floor(w.round.t * 8) % 2 === 0;
    const shielded = s.shieldLeft > 0;
    const shieldRapid = shielded && s.shieldLeft < TUNING.shield.rapidFlickerSeconds;
    const shieldFlicker = shielded && s.shieldLeft < TUNING.shield.flickerSeconds && Math.floor(w.round.t * (shieldRapid ? 22 : 14)) % 2 === 0;
    // Frost Phantom (the 'mist' decoration) is translucent: a soft frosty look, not a solid body.
    const baseAlpha = skin.deco === 'mist' ? 0.72 : s.kind === 'ghost' ? 0.8 : 1;
    const alpha = blink || shieldFlicker ? 0.3 : shielded ? 0.55 : baseAlpha;
    const margin = s.r + 12;
    const stride = s.r > 11 ? 2 : 1;
    const rim = num(s.kind === 'player' ? 'ink' : ROLE.danger);
    // Last life: a slow red pulse in the glow and halos. A shielded snake glows cyan instead (it takes priority: you cannot be on your last life and safe at once from this glow's point of view, but if both apply the shield is the more useful thing to see).
    const danger = this.lastLifeId === s.id;
    const throb = danger ? 0.5 + 0.5 * Math.sin(w.round.t * 5) : 0;
    const glowColor = shielded ? num('phase') : danger ? num(ROLE.danger) : haloColor;
    const misty = skin.deco === 'mist';
    const fuseFrom = tailStart(s);
    const fuse = 0.7 + 0.3 * Math.sin(w.round.t * 11 + s.id);
    const calm = this.calm;
    let used = 0;
    let coresUsed = 0;
    let halos = 0;
    let decos = 0;
    const spin = w.round.t;
    for (let i = stride; i < s.segCount; i += stride) {
      const x = s.segs[i * 2] ?? 0;
      const y = s.segs[i * 2 + 1] ?? 0;
      if (x < view.x - margin || x > view.right + margin || y < view.y - margin || y > view.bottom + margin) continue;
      // Ribbons end in a smooth point: behind the title over most of the body, in a round over the last stretch (the fuse).
      const along = Math.min(1, (s.segCount - 1 - i) / (calm ? Math.max(6, s.segCount * 0.55) : TAPER_SEGS));
      const smooth = along * along * (3 - 2 * along);
      const thin = calm ? FX.ribbon.taperCalm : FX.ribbon.taperPlay;
      const taper = thin + (1 - thin) * smooth;
      const d = (s.r * 2 * taper * this.life.swell(w, s, i)) / SEG;
      const vis = this.darkFrom && s.kind !== 'player' ? seen(this.darkFrom, x, y) : 1;
      if (vis < 0.03) continue;
      let o = v.outline[used];
      let b = v.body[used];
      if (!o || !b) {
        o = this.scene.add.image(0, 0, 'ribbon').setDepth(base);
        b = this.scene.add.image(0, 0, 'ribbon').setDepth(base + 0.004);
        v.outline.push(o);
        v.body.push(b);
      }
      // Enemy bodies are deadly, so they get a red rim. Yours is dark.
      o.setTint(rim).setPosition(x, y).setScale(d + (s.kind === 'player' ? 5 : 7) / SEG).setAlpha(alpha * vis).setVisible(true);
      const lit = !calm && i >= fuseFrom;
      if (i % (MOBILE_FX ? FX.ribbon.bloomStrideMobile : FX.ribbon.bloomStride) === 0) {
        let hl = v.halo[halos];
        if (!hl) {
          hl = this.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 0.5);
          v.halo.push(hl);
        }
        hl.setPosition(x, y).setScale((s.r * (misty ? FX.ribbon.bloomSize * 1.4 : FX.ribbon.bloomSize)) / 128).setTint(glowColor).setAlpha((calm ? 0.18 + 0.3 * (1 - smooth) : FX.ribbon.bloomAlpha + 0.2 * throb) * (misty ? 1.7 : 1) * vis * alpha).setVisible(true);
        halos++;
      }
      b.setPosition(x, y).setScale(d).setTint(lit ? lighten(num(ROLE.weak), i >= s.segCount - 3 ? 0.7 : 0.3) : custom ? mix(color, tailColor, i / s.segCount) : color).setAlpha((lit ? alpha * fuse : alpha) * vis).setVisible(true);
      used++;
      if (!lit && (s.kind === 'player' || !MOBILE_FX || i % FX.ribbon.coreStrideMobile === 0)) {
        let cr = v.core[coresUsed];
        if (!cr) {
          cr = this.scene.add.image(0, 0, 'ribbon').setDepth(base + 0.0045);
          v.core.push(cr);
        }
        cr.setPosition(x, y).setScale(d * FX.ribbon.core).setTint(lighten(color, 0.7)).setAlpha(FX.ribbon.coreAlpha * alpha * vis).setVisible(true);
        coresUsed++;
      }
      const scaled = skin.deco === 'fang' && i % 2 === 0 && !lit;
      if ((skin.deco === 'chevrons' && i % 3 === 0 && !lit) || skin.deco === 'wire' || scaled) {
        let dk = v.deco[decos];
        if (!dk) {
          dk = this.scene.add.image(0, 0, 'seg').setDepth(base + 0.005);
          v.deco.push(dk);
        }
        if (skin.deco === 'chevrons' || scaled) {
          const px = s.segs[(i - stride) * 2] ?? x;
          const py = s.segs[(i - stride) * 2 + 1] ?? y;
          const along = Math.atan2(py - y, px - x) + Math.PI / 2;
          if (scaled) dk.setTexture('scale').setRotation(along).setScale(d * 0.72).setTint(num('skinGildScale')).setAlpha(0.85 * vis * alpha);
          else dk.setTexture('chevron').setRotation(along).setScale(d * 0.95).setTint(lighten(color, 0.65)).setAlpha(0.9 * vis * alpha);
        } else {
          dk.setTexture('seg').setRotation(0).setScale(d * 0.38).setTint(num('glitch')).setAlpha((0.55 + 0.45 * Math.sin(spin * 18 + i * 1.7)) * vis * alpha);
        }
        dk.setPosition(x, y).setVisible(true);
        decos++;
      }
    }
    for (let k = decos; k < v.deco.length; k++) v.deco[k]?.setVisible(false);
    for (let k = coresUsed; k < v.core.length; k++) v.core[k]?.setVisible(false);
    for (let i = used; i < v.used; i++) {
      v.outline[i]?.setVisible(false);
      v.body[i]?.setVisible(false);
    }
    v.used = used;
    for (let k = halos; k < v.halo.length; k++) v.halo[k]?.setVisible(false);

    const ex = s.segs[(s.segCount - 1) * 2] ?? s.x;
    const ey = s.segs[(s.segCount - 1) * 2 + 1] ?? s.y;
    const tv = this.darkFrom && s.kind !== 'player' ? seen(this.darkFrom, ex, ey) : 1;
    // Amber means "snip me" in play; behind the title the tail glow wears the snake's own colour instead.
    v.tip.setTint(calm ? glowColor : num(ROLE.weak));
    v.tipCore.setTint(calm ? lighten(glowColor, 0.75) : lighten(num(ROLE.weak), 0.75));
    v.tip.setPosition(ex, ey).setScale((s.r * 7) / 128).setAlpha(alpha * fuse * tv).setVisible(tv > 0.03);
    v.tipCore.setPosition(ex, ey).setScale((s.r * 2.6) / 128).setAlpha(alpha * tv * (0.75 + 0.25 * fuse)).setVisible(tv > 0.03);
    const hv = this.darkFrom && s.kind !== 'player' ? seen(this.darkFrom, s.x, s.y) : 1;
    const hd = (s.r * 2 * HEAD_VISUAL) / SEG;
    v.head.setPosition(s.x, s.y).setScale(hd).setTint(lighten(color, 0.25)).setAlpha(alpha * hv).setVisible(hv > 0.03);
    v.horns.setVisible(skin.deco === 'fang' && hv > 0.03).setPosition(s.x, s.y).setScale(hd).setRotation(s.angle).setTint(lighten(num(skin.body[0]), 0.35)).setAlpha(alpha * hv);
    v.eyes.setPosition(s.x, s.y).setScale(hd).setRotation(s.angle).setAlpha(alpha * hv).setVisible(hv > 0.03);
    const look = this.life.pupils(w, s, this.dt);
    v.pupils.setPosition(s.x + look.x * hd, s.y + look.y * hd).setScale(hd).setRotation(s.angle).setAlpha(alpha * hv).setVisible(hv > 0.03);
    v.glow
      .setPosition(s.x, s.y)
      .setScale((s.r * (shielded ? 18 : s.boosting ? 15 : 12)) / 128)
      .setTint(glowColor)
      .setAlpha((danger ? 0.2 * throb : 0) + (shielded ? 0.85 : s.boosting ? 0.7 : 0.42) * Math.max(hv, this.darkFrom ? 0.6 : 0))
      .setVisible(true);
    const mate = this.myTeam !== undefined && s.kind !== 'player' && s.team === this.myTeam;
    const nameColor = mate && s.team ? css(TEAM_INFO[s.team].color) : css('white');
    if (v.labelColor !== nameColor) {
      v.labelColor = nameColor;
      v.label.setColor(nameColor);
    }
    v.label
      .setText(s.kind === 'player' ? 'YOU' : s.name)
      .setPosition(s.x, s.y - s.r - 8 / zoom)
      .setScale(1 / zoom)
      .setVisible(hv > 0.5 && this.showLabels);
    this.drawMarks(s, v, zoom, hv > 0.5 && this.showLabels);
    v.liveTag.setVisible(s.kind === 'live' && hv > 0.5 && this.showLabels).setPosition(s.x, s.y - s.r - 24 / zoom).setScale(1 / zoom);
  }
}
