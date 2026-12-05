/** The path a snake's head has travelled. The body is sampled from it at even spacing. */
const MIN_POINT_GAP = 3;

export class Trail {
  private xs: number[] = [];
  private ys: number[] = [];
  private start = 0;
  private total = 0;

  /** A straight tail of `length` behind a head at (x, y) facing `angle`. */
  constructor(x: number, y: number, angle: number, length: number) {
    const steps = Math.ceil(length / MIN_POINT_GAP);
    for (let i = steps; i >= 0; i--) {
      this.xs.push(x - Math.cos(angle) * i * MIN_POINT_GAP);
      this.ys.push(y - Math.sin(angle) * i * MIN_POINT_GAP);
    }
    this.total = steps * MIN_POINT_GAP;
  }

  private get count(): number {
    return this.xs.length - this.start;
  }

  /** Record the head position if it moved far enough since the last point. */
  push(x: number, y: number): void {
    const n = this.xs.length;
    const lx = this.xs[n - 1] ?? x;
    const ly = this.ys[n - 1] ?? y;
    const d = Math.hypot(x - lx, y - ly);
    if (d < MIN_POINT_GAP) return;
    this.xs.push(x);
    this.ys.push(y);
    this.total += d;
  }

  /** Drop the oldest points so the path is no longer than `maxLength`. */
  trim(maxLength: number): void {
    while (this.count > 2) {
      const s = this.start;
      const seg = Math.hypot((this.xs[s + 1] ?? 0) - (this.xs[s] ?? 0), (this.ys[s + 1] ?? 0) - (this.ys[s] ?? 0));
      if (this.total - seg < maxLength) break;
      this.total -= seg;
      this.start++;
    }
    if (this.start > 512) {
      this.xs = this.xs.slice(this.start);
      this.ys = this.ys.slice(this.start);
      this.start = 0;
    }
  }

  /**
   * Fill `out` with `count` points (x, y interleaved) at `spacing` apart, starting at the head (hx, hy)
   * and walking back along the path. If the path is short, the last point repeats.
   */
  sample(hx: number, hy: number, spacing: number, count: number, out: Float32Array): void {
    let px = hx;
    let py = hy;
    let emitted = 0;
    let remaining = 0;
    for (let i = this.xs.length - 1; i >= this.start && emitted < count; i--) {
      const nx = this.xs[i] ?? px;
      const ny = this.ys[i] ?? py;
      const seg = Math.hypot(nx - px, ny - py);
      while (remaining <= seg && emitted < count) {
        const t = seg === 0 ? 0 : remaining / seg;
        out[emitted * 2] = px + (nx - px) * t;
        out[emitted * 2 + 1] = py + (ny - py) * t;
        emitted++;
        remaining += spacing;
      }
      remaining -= seg;
      px = nx;
      py = ny;
    }
    while (emitted < count) {
      out[emitted * 2] = px;
      out[emitted * 2 + 1] = py;
      emitted++;
    }
  }

  get length(): number {
    return this.total;
  }
}
