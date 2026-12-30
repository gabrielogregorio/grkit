import type { Axis } from '@/shared/math/axes';
import type { Shake } from './shake';

/** One minute on the drum. Each bin has the lowest and the highest reading of its instant. */
export interface DrumRow {
  readonly minute: number;
  readonly bins: (readonly [low: number, high: number] | null)[];
}

export const [DRUM_ROWS, DRUM_BINS] = [10, 300];

export class Drum {
  rows: readonly DrumRow[] = [];
  private axis: Axis | null = null;

  /** `clock` turns the time of the sample into seconds of the wall clock. */
  add({ time, value }: Shake, axis: Axis, clock: number): void {
    if (axis !== this.axis) {
      this.axis = axis;
      this.rows = [];
    }
    const wall = time + clock;
    const minute = Math.floor(wall / 60);
    const row = this.rowOf(minute);
    const slot = Math.min(DRUM_BINS - 1, Math.floor(((wall % 60) / 60) * DRUM_BINS));
    const [low, high] = row.bins[slot] ?? [Infinity, -Infinity];
    row.bins[slot] = [Math.min(low, value[axis]), Math.max(high, value[axis])];
  }

  private rowOf(minute: number): DrumRow {
    const newest = this.rows.at(-1);
    if (newest?.minute === minute) {
      return newest;
    }
    const row = { minute, bins: Array.from({ length: DRUM_BINS }, () => null) };
    this.rows = [...this.rows, row].slice(-DRUM_ROWS);

    return row;
  }
}
