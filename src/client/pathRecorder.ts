import { MAX_SAMPLES, SAMPLE_EVERY_TICKS, encodePath } from '../shared/run.ts';
import type { Sample } from '../shared/run.ts';

/** Records the player's feet position 10 times a second (every 6 sim ticks), up to the cap. */
export class PathRecorder {
  private samples: Sample[] = [];

  reset(x: number, y: number): void {
    this.samples = [[Math.round(x), Math.round(y)]];
  }

  /** Call after each sim step with the new tick. */
  onTick(tick: number, x: number, y: number): void {
    if (tick % SAMPLE_EVERY_TICKS === 0 && this.samples.length < MAX_SAMPLES) this.samples.push([Math.round(x), Math.round(y)]);
  }

  encode(): string {
    return encodePath(this.samples);
  }
}
