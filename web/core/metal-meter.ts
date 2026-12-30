// Turns magnetometer readings into "how much metal is near".
import type { Axes } from './types.ts';
import { mapAxes } from './vectors.ts';

const SETTLE_SECONDS = 1;
const SETTLE_SPAN = 4;
const SETTLE_LIMIT = 6;
const FOLLOW_SECONDS = 5;
const FOLLOW_ALERT_SECONDS = 30;
const LEAST_LESSON = 20;
export const [MIN_THRESHOLD, MAX_THRESHOLD] = [3, 150];

export interface MetalOptions {
  threshold: number;
  ignoreTurns: boolean;
  follow: boolean;
  sound: boolean;
  vibrate: boolean;
}
export const METAL_DEFAULTS: Readonly<MetalOptions> = {
  threshold: 15,
  ignoreTurns: true,
  follow: true,
  sound: true,
  vibrate: true,
};

interface Field {
  readonly vector: Axes;
  readonly total: number;
}

export class MetalMeter {
  base: Field | null = null;
  change = 0;
  private readonly options: Readonly<MetalOptions>;
  private window: (Field & { readonly seconds: number })[] = [];
  private lesson: Field[] | null = null;
  private lastSeconds = 0;

  constructor(options: Readonly<MetalOptions>) {
    this.options = options;
  }

  restart(): void {
    this.base = null;
    this.window = [];
    this.lesson = null;
    this.change = 0;
  }

  /**
   * Turning the phone turns the vector but keeps its length, so ignoring turns compares only the total field.
   * The full vector is more sensitive, but only makes sense with the phone always in the same position.
   */
  private distance(vector: Axes, base: Field): number {
    return this.options.ignoreTurns
      ? Math.abs(Math.hypot(...vector) - base.total)
      : Math.hypot(...mapAxes(vector, (value, axis) => value - base.vector[axis]));
  }

  add(vector: Axes, seconds: number): number {
    const total = Math.hypot(...vector);
    if (!this.base) {
      this.window.push({ vector, total, seconds });
      const first = this.window[0]?.seconds ?? seconds;
      const recent = this.window.filter((entry) => seconds - entry.seconds <= SETTLE_SECONDS);
      const totals = recent.map((entry) => entry.total);
      // The first readings after opening may still be far off while the sensor settles.
      if (
        seconds - first >= SETTLE_SECONDS &&
        (Math.max(...totals) - Math.min(...totals) < SETTLE_SPAN || seconds - first > SETTLE_LIMIT)
      ) {
        this.base = average(recent);
        this.window = [];
      }
      this.lastSeconds = seconds;

      return 0;
    }
    const { base } = this;
    this.change = this.distance(vector, base);
    const step = Math.min(0.5, Math.max(0, seconds - this.lastSeconds));
    this.lastSeconds = seconds;
    if (this.lesson) {
      this.lesson.push({ vector, total });
    } else if (this.options.follow) {
      // The reference follows slow drift. Over the limit it nearly stops, so a found piece keeps sounding.
      const pull = 1 - Math.exp(-step / (this.change > this.options.threshold ? FOLLOW_ALERT_SECONDS : FOLLOW_SECONDS));
      this.base = {
        total: base.total + (total - base.total) * pull,
        vector: mapAxes(base.vector, (value, axis) => value + (vector[axis] - value) * pull),
      };
    }

    return this.change;
  }

  startLesson(): void {
    this.lesson = [];
  }

  /** Threshold just above what this place varies on its own, or null without enough readings. */
  endLesson(): number | null {
    const readings = this.lesson ?? [];
    this.lesson = null;
    if (readings.length < LEAST_LESSON) {
      return null;
    }
    const base = average(readings);
    this.base = base;
    const noise =
      readings.map((entry) => this.distance(entry.vector, base)).sort((a, b) => a - b)[
        Math.floor(readings.length * 0.98)
      ] ?? 0;

    return Math.min(MAX_THRESHOLD, Math.max(MIN_THRESHOLD, Math.ceil(noise * 1.3 + 1)));
  }
}

function average(entries: readonly Field[]): Field {
  return {
    total: entries.reduce((sum, entry) => sum + entry.total, 0) / entries.length,
    vector: mapAxes(
      [0, 0, 0],
      (_, axis) => entries.reduce((sum, entry) => sum + entry.vector[axis], 0) / entries.length,
    ),
  };
}
