import { mapAxes } from '@/shared/math/axes';
import type { Axes } from '@/shared/math/types';
import { dominantFrequency } from './dominant-frequency';
import { HighPass } from './high-pass';
import { RATE, type Shake } from './shake';

export interface QuakeRecord {
  /** Start, on the clock of the sensor. */
  readonly time: number;
  readonly duration: number;
  readonly peak: number;
  readonly frequency: number;
  readonly samples: readonly Shake[];
}
interface RunningEvent {
  readonly samples: Shake[];
  readonly started: number;
  readonly background: number;
  quietSince: number | null;
  peak: number;
}
interface Listeners {
  readonly onStart?: () => void;
  readonly onRecord?: (record: QuakeRecord) => void;
}

const SETTLE_SECONDS = 4;
const GAP_SECONDS = 0.5;
// STA/LTA (Allen, 1978): the average of the last instants against the average of the background.
const [SHORT_SECONDS, LONG_SECONDS] = [0.5, 15];
const [TRIGGER_RATIO, RELEASE_RATIO] = [4, 1.6];
const QUIET_SECONDS = 2.5;
export const BEFORE_SECONDS = 3;
const LONGEST_SECONDS = 120;
/** Smallest shake in m/s² that counts as an event. */
export const SENSITIVITY = { high: 0.02, medium: 0.06, low: 0.25 };

const newFilters = (): readonly [HighPass, HighPass, HighPass] => [new HighPass(), new HighPass(), new HighPass()];

/** Finds the tremors in the readings of the accelerometer. */
export class Seismograph {
  threshold = SENSITIVITY.medium;
  private filters = newFilters();
  private bucket: { readonly slot: number; sum: Axes; count: number } | null = null;
  private lastTime: number | null = null;
  private began: number | null = null;
  private short = 0;
  private long: number | null = null;
  private before: Shake[] = [];
  private event: RunningEvent | null = null;

  constructor(private readonly listeners: Listeners = {}) {}

  private restart(): void {
    this.filters = newFilters();
    this.bucket = null;
    this.began = null;
    this.short = 0;
    this.long = null;
    this.before = [];
    this.event = null;
  }

  get ready(): boolean {
    return this.long !== null;
  }

  get shaking(): boolean {
    return this.event !== null;
  }

  /** Takes raw readings at any rate and returns the new evenly spaced samples. */
  add(vector: Axes, time: number): Shake[] {
    if (this.lastTime !== null && (time < this.lastTime || time - this.lastTime > GAP_SECONDS)) {
      this.finish();
      this.restart();
    }
    this.lastTime = time;
    const slot = Math.floor(time * RATE);
    const made: Shake[] = [];
    if (this.bucket && slot > this.bucket.slot) {
      const { sum, count, slot: first } = this.bucket;
      const mean = mapAxes(sum, (value) => value / count);
      // A slot without a reading repeats the previous one, so the spacing stays even.
      for (let at = first; at < slot; at += 1) {
        const sample = this.process(mean, at / RATE);
        if (sample) {
          made.push(sample);
        }
      }
      this.bucket = null;
    }
    this.bucket ??= { slot, sum: [0, 0, 0], count: 0 };
    this.bucket.sum = mapAxes(this.bucket.sum, (sum, axis) => sum + vector[axis]);
    this.bucket.count += 1;

    return made;
  }

  private process(mean: Axes, time: number): Shake | null {
    const value = mapAxes(mean, (part, axis) => this.filters[axis].next(part));
    this.began ??= time;
    if (time - this.began < SETTLE_SECONDS) {
      return null;
    }
    const sample = { time, value };
    const size = Math.hypot(...value);
    const background = this.long ?? size;
    this.long = background;
    this.short += (size - this.short) / (SHORT_SECONDS * RATE);
    if (this.event) {
      this.follow(this.event, sample, size);

      return sample;
    }
    this.before = [...this.before, sample].slice(-BEFORE_SECONDS * RATE);
    const settled = time - this.began > SETTLE_SECONDS + 1;
    if (settled && size >= this.threshold && this.short > TRIGGER_RATIO * background) {
      this.event = { samples: [...this.before], started: time, quietSince: null, background, peak: size };
      this.listeners.onStart?.();
    } else {
      this.long += (size - background) / (LONG_SECONDS * RATE);
    }

    return sample;
  }

  private follow(event: RunningEvent, sample: Shake, size: number): void {
    event.samples.push(sample);
    event.peak = Math.max(event.peak, size);
    const quiet = this.short < Math.max(RELEASE_RATIO * event.background, this.threshold * 0.25);
    event.quietSince = quiet ? (event.quietSince ?? sample.time) : null;
    const tooLong = sample.time - event.started > LONGEST_SECONDS;
    if (tooLong) {
      // Something kept shaking, like a washing machine: from now on that is the background.
      this.long = this.short;
    }
    if (tooLong || (event.quietSince !== null && sample.time - event.quietSince >= QUIET_SECONDS)) {
      this.finish();
    }
  }

  /** Closes the running event, if any, and reports it. */
  finish(): void {
    const { event } = this;
    this.event = null;
    this.before = [];
    if (event) {
      const { samples, started, peak, quietSince } = event;
      const end = quietSince ?? samples.at(-1)?.time ?? started;
      this.listeners.onRecord?.({
        time: started,
        duration: Math.max(0.1, end - started),
        peak,
        frequency: dominantFrequency(samples),
        samples,
      });
    }
  }
}
