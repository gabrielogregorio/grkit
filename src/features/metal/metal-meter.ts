import { mapAxes } from '@/shared/math/axes';
import { clamp } from '@/shared/math/angles';
import { mean } from '@/shared/math/mean';
import type { Axes } from '@/shared/math/types';
import { MAX_THRESHOLD, MIN_THRESHOLD, type MetalOptions } from './metal-options';

const SETTLE_SECONDS = 1;
const SETTLE_SPAN = 4;
const SETTLE_LIMIT = 6;
const FOLLOW_SECONDS = 5;
const FOLLOW_ALERT_SECONDS = 30;
const LEAST_LESSON = 20;

interface Field {
  readonly vector: Axes;
  readonly total: number;
}

function average(entries: readonly Field[]): Field {
  return {
    total: mean(entries.map(({ total }) => total)),
    vector: mapAxes([0, 0, 0], (_, axis) => mean(entries.map(({ vector }) => vector[axis]))),
  };
}

/** Turns magnetometer readings into "how much metal is near". */
export class MetalMeter {
  base: Field | null = null;
  change = 0;
  private window: (Field & { readonly seconds: number })[] = [];
  private lesson: Field[] | null = null;
  private lastSeconds = 0;

  constructor(private options: MetalOptions) {}

  setOptions(options: MetalOptions): void {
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
  private distance({ vector, total }: Field, base: Field): number {
    return this.options.ignoreTurns
      ? Math.abs(total - base.total)
      : Math.hypot(...mapAxes(vector, (value, axis) => value - base.vector[axis]));
  }

  /** The change from the reference, zero while there is none. */
  add(vector: Axes, seconds: number): number {
    const field = { vector, total: Math.hypot(...vector) };
    const step = clamp(seconds - this.lastSeconds, 0, 0.5);
    this.lastSeconds = seconds;
    if (!this.base) {
      this.base = this.settle(field, seconds);

      return 0;
    }
    this.change = this.distance(field, this.base);
    if (this.lesson) {
      this.lesson.push(field);
    } else if (this.options.follow) {
      this.base = this.pulled(this.base, field, step);
    }

    return this.change;
  }

  /** The first readings after opening may still be far off while the sensor settles. */
  private settle(field: Field, seconds: number): Field | null {
    this.window.push({ ...field, seconds });
    const waited = seconds - (this.window[0]?.seconds ?? seconds);
    const recent = this.window.filter((entry) => seconds - entry.seconds <= SETTLE_SECONDS);
    const totals = recent.map((entry) => entry.total);
    const steady = Math.max(...totals) - Math.min(...totals) < SETTLE_SPAN;
    if (waited < SETTLE_SECONDS || (!steady && waited <= SETTLE_LIMIT)) {
      return null;
    }
    this.window = [];

    return average(recent);
  }

  /** The reference follows slow drift. Over the limit it nearly stops, so a found piece keeps sounding. */
  private pulled(base: Field, { vector, total }: Field, step: number): Field {
    const pace = this.change > this.options.threshold ? FOLLOW_ALERT_SECONDS : FOLLOW_SECONDS;
    const pull = 1 - Math.exp(-step / pace);

    return {
      total: base.total + (total - base.total) * pull,
      vector: mapAxes(base.vector, (value, axis) => value + (vector[axis] - value) * pull),
    };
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
    const distances = readings.map((entry) => this.distance(entry, base)).sort((a, b) => a - b);
    const noise = distances[Math.floor(distances.length * 0.98)] ?? 0;

    return clamp(Math.ceil(noise * 1.3 + 1), MIN_THRESHOLD, MAX_THRESHOLD);
  }
}
