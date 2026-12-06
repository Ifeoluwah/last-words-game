import { TUNING } from '../shared/snake/tuning.ts';
import type { World } from '../shared/snake/types.ts';

/** How much closer the camera gets at the peak of the beat. */
const ZOOM_IN = 0.08;
/** The camera never zooms out past this to keep the killer in view. */
const ZOOM_OUT_LIMIT = 0.92;
/** How much of the killer's view of the crash fits on the screen: the share of the half-screen it may use. */
const FRAME = 0.8;

/**
 * The beat when you die: slow motion while the camera leans in on the crash point (and a little toward whoever did it),
 * then the ghost starts. The camera never leans in so far that the killer leaves the screen.
 */
export class DeathBeat {
  private x = 0;
  private y = 0;
  private killerId: number | null = null;

  start(x: number, y: number, killerId: number | null): void {
    this.x = x;
    this.y = y;
    this.killerId = killerId;
  }

  /** Where the camera looks and how much extra zoom it has while `slowLeft` seconds of the beat remain. */
  camera(w: World, slowLeft: number, baseZoom: number, width: number, height: number): { x: number; y: number; zoomMul: number } {
    const p = Math.max(0, Math.min(1, 1 - slowLeft / TUNING.death.slowMoSeconds));
    let zoomMul = 1 + ZOOM_IN * Math.sin(p * Math.PI);
    let cx = this.x;
    let cy = this.y;
    const killer = this.killerId === null ? undefined : w.snakes.find((s) => s.id === this.killerId);
    if (killer?.alive) {
      const dx = killer.x - this.x;
      const dy = killer.y - this.y;
      const dist = Math.hypot(dx, dy);
      // Look a third of the way toward the killer, and make sure that spot is still well inside the screen.
      cx += dx * 0.33;
      cy += dy * 0.33;
      const half = Math.min(width, height) / 2 / baseZoom;
      const fits = (half * FRAME) / Math.max(1, dist * 0.67);
      zoomMul = Math.max(ZOOM_OUT_LIMIT, Math.min(zoomMul, fits));
    }
    return { x: cx, y: cy, zoomMul };
  }
}
