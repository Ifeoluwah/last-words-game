import * as Phaser from 'phaser';
import type { Snake } from '../shared/snake/types.ts';
/** Screen pixels kept clear at the top (the clock and score) and at the bottom (kills and score, the Skip button). */
const TOP_RESERVED = 150;
const BOTTOM_RESERVED = 100;
type Point = { x: number; y: number };
/**
 * Where a hint label goes so it never sits on your snake, on what you are meant to look at, or on the clock: it picks
 * the best of three places (above the head, below it, behind the tail) by how far each is from the body and from
 * `avoid` points, and rules out the strips at the top and bottom of the screen. Above the head wins ties.
 */
export const hintSpot = (me: Snake, view: Phaser.Geom.Rectangle, zoom: number, avoid: readonly Point[] = []): { x: number; y: number } => {
  const gap = (me.r + 62) / zoom;
  const last = Math.max(0, me.segCount - 1);
  const tx = me.segs[last * 2] ?? me.x;
  const ty = me.segs[last * 2 + 1] ?? me.y;
  const away = Math.hypot(tx - me.x, ty - me.y) || 1;
  const candidates: Point[] = [
    { x: me.x, y: me.y - gap },
    { x: me.x, y: me.y + gap },
    { x: me.x - gap * 2.2, y: me.y - gap * 0.6 },
    { x: me.x + gap * 2.2, y: me.y - gap * 0.6 },
    { x: tx + ((tx - me.x) / away) * gap * 0.9, y: ty + ((ty - me.y) / away) * gap * 0.9 },
  ];
  const score = (p: Point): number => {
    let d = Infinity;
    for (let i = 0; i < me.segCount; i += 3) d = Math.min(d, Math.hypot((me.segs[i * 2] ?? me.x) - p.x, (me.segs[i * 2 + 1] ?? me.y) - p.y));
    for (const a of avoid) d = Math.min(d, Math.hypot(a.x - p.x, a.y - p.y));
    const screenY = (p.y - view.y) * zoom;
    const outside = screenY < TOP_RESERVED || screenY > view.height * zoom - BOTTOM_RESERVED;
    const screenX = (p.x - view.x) * zoom;
    const sideOut = screenX < 130 || screenX > view.width * zoom - 130;
    return outside || sideOut ? d - 100000 : d;
  };
  let best = candidates[0] ?? { x: me.x, y: me.y - gap };
  let bestScore = -Infinity;
  for (const c of candidates) {
    const s = score(c);
    if (s > bestScore + 0.5) {
      bestScore = s;
      best = c;
    }
  }
  return best;
};
