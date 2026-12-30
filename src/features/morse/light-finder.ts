import { at } from '@/shared/math/at';
import type { Level } from './slicer';

const KEPT_MS = 4000;
const LOOK_EVERY = 4;
const SMALLEST_BLINK = 25;

/** Finds in the picture the spot that blinks most and follows it. Each frame is a grid of brightness values. */
export class LightFinder {
  spot: number | null = null;
  private readonly frames: { readonly cells: Uint8Array; readonly time: number }[] = [];
  private count = 0;

  constructor(
    private readonly columns: number,
    private readonly rows: number,
  ) {}

  /** The brightness at the spot, and the earlier samples when the spot has just changed. */
  add(cells: Uint8Array, time: number): { readonly value: number; readonly past: readonly Level[] } {
    this.frames.push({ cells, time });
    while (time - (this.frames[0]?.time ?? time) > KEPT_MS) {
      this.frames.shift();
    }
    this.count += 1;
    const moved = this.count % LOOK_EVERY === 0 && this.look();
    const { spot } = this;
    if (spot === null) {
      return { value: 0, past: [] };
    }
    const past = moved
      ? this.frames.slice(0, -1).map((frame) => ({ value: this.brightest(frame.cells, spot), time: frame.time }))
      : [];

    return { value: this.brightest(cells, spot), past };
  }

  /** Looks for the spot again. Tells whether it moved. */
  private look(): boolean {
    const ranges = this.ranges();
    const best = ranges.reduce((chosen, range, index) => (range > at(ranges, chosen) ? index : chosen), 0);
    const { spot } = this;
    if (
      at(ranges, best) < SMALLEST_BLINK ||
      (spot !== null && (this.isNear(best, spot) || at(ranges, best) <= at(ranges, spot) * 1.5))
    ) {
      return false;
    }
    this.spot = best;

    return true;
  }

  private isNear(one: number, other: number): boolean {
    const across = Math.abs((one % this.columns) - (other % this.columns));
    const down = Math.abs(Math.floor(one / this.columns) - Math.floor(other / this.columns));

    return Math.max(across, down) <= 1;
  }

  private ranges(): Uint8Array {
    const size = this.columns * this.rows;
    const low = new Uint8Array(size).fill(255);
    const high = new Uint8Array(size);
    for (const { cells } of this.frames) {
      for (let i = 0; i < size; i += 1) {
        low[i] = Math.min(at(low, i), at(cells, i));
        high[i] = Math.max(at(high, i), at(cells, i));
      }
    }

    return high.map((value, index) => value - at(low, index));
  }

  /** Brightest of the spot and its neighbors, so a trembling hand does not lose the light. */
  private brightest(cells: Uint8Array, spot: number): number {
    const column = spot % this.columns;
    const row = Math.floor(spot / this.columns);
    let value = 0;
    for (let y = Math.max(0, row - 1); y <= Math.min(this.rows - 1, row + 1); y += 1) {
      for (let x = Math.max(0, column - 1); x <= Math.min(this.columns - 1, column + 1); x += 1) {
        value = Math.max(value, at(cells, y * this.columns + x));
      }
    }

    return value;
  }
}
