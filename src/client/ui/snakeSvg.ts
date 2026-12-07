import { css } from '../../shared/theme.ts';
import type { ThemeColor } from '../../shared/theme.ts';
import { HORN } from '../../shared/skins.ts';
import type { SkinDef } from '../../shared/skins.ts';

/**
 * A skin's snake as a small inline SVG, for the skin picker. It copies how `SnakeView` draws the skin in the arena:
 * round segments with a dark rim, the body blending from the head colour to the tail colour, a lighter core, a soft
 * glow in the skin's glow colour, and the skin's decoration (chevrons, frosted mist, glitch wire, gilded scales and horns). Colours
 * come only from the skin definition and theme.ts. Plain DOM, so it needs no WebGL and leaves the arena untouched.
 * Each segment carries `--i` (its place from the tail) so CSS can run a slither wave down the body.
 */
const NS = 'http://www.w3.org/2000/svg';
const W = 100;
const H = 60;
const SEGS = 15;
const TAIL_X = 12;
const HEAD_X = 82;
const MID_Y = 32;
const WAVE = 10;
const HEAD_R = 7;
const TAIL_R = 3.2;

type Seg = { x: number; y: number; r: number; i: number };

const el = (tag: string, attrs: Record<string, string | number>): SVGElement => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

/** Theme colour `name` lightened toward white by `amount` (0 to 1), like the arena's `lighten`. */
const light = (name: ThemeColor, amount: number): string => `color-mix(in srgb, ${css(name)}, ${css('snow')} ${Math.round(amount * 100)}%)`;

/** Segment centres along a gentle S-curve, tail first, thinning toward the tail like the arena's calm ribbon. */
const segments = (): Seg[] => {
  const out: Seg[] = [];
  for (let i = 0; i < SEGS; i++) {
    const u = i / (SEGS - 1);
    const along = Math.min(1, u / 0.55);
    const smooth = along * along * (3 - 2 * along);
    out.push({ x: TAIL_X + u * (HEAD_X - TAIL_X), y: MID_Y + Math.sin(u * Math.PI * 1.6) * WAVE, r: TAIL_R + (HEAD_R - TAIL_R) * smooth, i });
  }
  return out;
};

/** One element per segment, tagged for the slither wave. `style` adds CSS (used for color-mix fills). */
const seg = (tag: string, s: Seg, attrs: Record<string, string | number>, cls = '', style = ''): SVGElement => {
  const e = el(tag, attrs);
  e.setAttribute('class', `sk-seg${cls ? ` ${cls}` : ''}`);
  e.setAttribute('style', `--i:${s.i}${style ? `;${style}` : ''}`);
  return e;
};

export const snakeSvg = (def: SkinDef): SVGSVGElement => {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', `snake-preview deco-${def.deco}`);
  svg.setAttribute('aria-hidden', 'true');
  const [headColor, tailColor] = def.body;
  const glowColor = def.glow ?? headColor;
  const misty = def.deco === 'mist';
  const id = `sk-${def.id}`;
  const segs = segments();
  const head = segs[segs.length - 1] ?? { x: HEAD_X, y: MID_Y, r: HEAD_R, i: SEGS - 1 };
  const before = segs[segs.length - 2] ?? head;
  const angle = Math.atan2(head.y - before.y, head.x - before.x);

  const defs = el('defs', {});
  const grad = el('linearGradient', { id: `${id}-body`, gradientUnits: 'userSpaceOnUse', x1: TAIL_X, y1: 0, x2: HEAD_X, y2: 0 });
  grad.append(el('stop', { offset: 0, 'stop-color': css(tailColor) }), el('stop', { offset: 1, 'stop-color': css(headColor) }));
  const blur = el('filter', { id: `${id}-glow`, x: '-50%', y: '-50%', width: '200%', height: '200%' });
  blur.append(el('feGaussianBlur', { stdDeviation: misty ? 4.5 : 3.2 }));
  defs.append(grad, blur);
  svg.append(defs);

  const layer = (cls: string, extra: Record<string, string | number> = {}): SVGElement => {
    const g = el('g', extra);
    g.setAttribute('class', cls);
    svg.append(g);
    return g;
  };
  const glow = layer('sk-glow', { filter: `url(#${id}-glow)`, opacity: misty ? 0.85 : 0.6 });
  const rim = layer('sk-rim');
  const body = layer('sk-body', { opacity: misty ? 0.72 : 1 });
  const core = layer('sk-core', { opacity: misty ? 0.5 : 0.35 });
  const deco = layer('sk-deco');

  for (const s of segs) {
    glow.append(seg('circle', s, { cx: s.x, cy: s.y, r: s.r * 1.5, fill: css(glowColor) }));
    rim.append(seg('circle', s, { cx: s.x, cy: s.y, r: s.r + 1.2, fill: css('ink') }));
    body.append(seg('circle', s, { cx: s.x, cy: s.y, r: s.r, fill: `url(#${id}-body)` }));
    core.append(seg('circle', s, { cx: s.x, cy: s.y, r: s.r * 0.45 }, '', `fill:${light(headColor, 0.7)}`));
    if (def.deco === 'chevrons' && s.i % 3 === 1) {
      const a = Math.atan2((segs[s.i + 1]?.y ?? s.y) - s.y, (segs[s.i + 1]?.x ?? s.x) - s.x);
      const d = s.r * 0.6;
      const tipX = s.x + Math.cos(a) * d;
      const tipY = s.y + Math.sin(a) * d;
      const back = (side: number): string => `${s.x - Math.cos(a) * d * 0.4 + Math.cos(a + side * Math.PI / 2) * d},${s.y - Math.sin(a) * d * 0.4 + Math.sin(a + side * Math.PI / 2) * d}`;
      deco.append(seg('polyline', s, { points: `${back(-1)} ${tipX},${tipY} ${back(1)}`, fill: 'none', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, '', `stroke:${light(headColor, 0.65)}`));
    }
    if (def.deco === 'fang' && s.i % 2 === 0 && s.i < SEGS - 1) {
      // A darker diamond scale along the back, long along the body (skinArt.ts 'scale').
      const a = Math.atan2((segs[s.i + 1]?.y ?? s.y) - s.y, (segs[s.i + 1]?.x ?? s.x) - s.x);
      const L = s.r * 0.75;
      const W = s.r * 0.42;
      const pt = (along: number, across: number): string => `${s.x + Math.cos(a) * along - Math.sin(a) * across},${s.y + Math.sin(a) * along + Math.cos(a) * across}`;
      deco.append(seg('polygon', s, { points: [pt(L, 0), pt(0, W), pt(-L, 0), pt(0, -W)].join(' '), fill: css('skinGildScale'), opacity: 0.85 }));
    }
    if (def.deco === 'wire') deco.append(seg('circle', s, { cx: s.x, cy: s.y, r: Math.max(1, s.r * 0.38), fill: css('glitch') }, 'sk-wire'));
  }

  // Head: lighter than the body, eyes facing along the body like the arena's eyes sprite, horns for Gilded Fang.
  const headG = layer('sk-head sk-seg', { style: `--i:${head.i}` });
  headG.append(el('circle', { cx: head.x, cy: head.y, r: head.r * 1.075 + 1.2, fill: css('ink') }));
  headG.append(el('circle', { cx: head.x, cy: head.y, r: head.r * 1.075, style: `fill:${light(headColor, 0.25)}` }));
  for (const side of [-1, 1]) {
    const ex = head.x + Math.cos(angle) * head.r * 0.3 + Math.cos(angle + side * Math.PI / 2) * head.r * 0.45;
    const ey = head.y + Math.sin(angle) * head.r * 0.3 + Math.sin(angle + side * Math.PI / 2) * head.r * 0.45;
    headG.append(el('circle', { cx: ex, cy: ey, r: head.r * 0.32, fill: css('white') }));
    headG.append(el('circle', { cx: ex + Math.cos(angle) * head.r * 0.12, cy: ey + Math.sin(angle) * head.r * 0.12, r: head.r * 0.17, fill: css('ink') }));
  }
  if (def.deco === 'fang') {
    // The same two horns as the arena's 'horns' texture (skinArt.ts), in its 16-px-head units, turned with the head.
    const u = (head.r * 1.075) / 16;
    const at = (r: number, deg: number): string => {
      const t = angle + (deg * Math.PI) / 180;
      return `${head.x + Math.cos(t) * r * u} ${head.y + Math.sin(t) * r * u}`;
    };
    for (const side of [-1, 1]) {
      const [b1, k1, tip, k2, b2] = HORN.map(([r, deg]) => at(r, deg * side));
      const d = `M ${b1} Q ${k1} ${tip} Q ${k2} ${b2} Z`;
      headG.insertBefore(el('path', { d, stroke: css('skinGildScale'), 'stroke-width': 0.8, style: `fill:${light(headColor, 0.35)}` }), headG.firstChild);
    }
  }
  return svg;
};
