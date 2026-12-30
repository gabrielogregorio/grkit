// Seismograph math: filtering, event detection, intensity and a synthetic quake.
import { last } from './list.ts';
import type { Axes } from './types.ts';
import { AXIS_ORDER, axesOf, mapAxes } from './vectors.ts';

export interface Shake {
  readonly time: number;
  readonly value: Axes;
}
export interface QuakeRecord {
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
interface Options {
  readonly threshold?: number;
  readonly onevent?: (record: QuakeRecord) => void;
  readonly onstart?: () => void;
}

export const RATE = 50;
const HIGH_PASS_HZ = 0.5;
const SETTLE_SECONDS = 4;
const GAP_SECONDS = 0.5;
// STA/LTA (Allen, 1978): the average of the last instants against the average of the background.
const [SHORT_SECONDS, LONG_SECONDS] = [0.5, 15];
const [TRIGGER_RATIO, RELEASE_RATIO] = [4, 1.6];
const QUIET_SECONDS = 2.5;
const BEFORE_SECONDS = 3;
const LONGEST_SECONDS = 120;
/** Smallest shake in m/s² that counts as an event. */
export const SENSITIVITY = { high: 0.02, medium: 0.06, low: 0.25 };
const LEVELS = [
  { limit: 1.5, roman: 'I', name: 'não sentido' },
  { limit: 3.5, roman: 'II-III', name: 'fraco' },
  { limit: 4.5, roman: 'IV', name: 'leve' },
  { limit: 5.5, roman: 'V', name: 'moderado' },
  { limit: 6.5, roman: 'VI', name: 'forte' },
  { limit: 7.5, roman: 'VII', name: 'muito forte' },
  { limit: 8.5, roman: 'VIII', name: 'severo' },
  { limit: 9.5, roman: 'IX', name: 'violento' },
];
const STRONGEST = { roman: 'X', name: 'extremo' };

/** Modified Mercalli intensity from peak acceleration in m/s² (Wald et al., 1999). */
export function intensity(peak: number): { readonly roman: string; readonly name: string } {
  const logarithm = Math.log10(Math.max(1e-6, peak * 100));
  const low = 2.2 * logarithm + 1;
  const value = Math.max(1, low < 5 ? low : 3.66 * logarithm - 1.66);

  return LEVELS.find(({ limit }) => value < limit) ?? STRONGEST;
}

/** Second-order Butterworth high-pass: removes gravity and slow tilt. */
class HighPass {
  private readonly b: number;
  private readonly a1: number;
  private readonly a2: number;
  private start: number | null = null;
  private z1 = 0;
  private z2 = 0;

  constructor() {
    const k = Math.tan((Math.PI * HIGH_PASS_HZ) / RATE);
    const norm = 1 / (1 + Math.SQRT2 * k + k * k);
    this.b = norm;
    this.a1 = 2 * (k * k - 1) * norm;
    this.a2 = (1 - Math.SQRT2 * k + k * k) * norm;
  }

  next(raw: number): number {
    this.start ??= raw;
    const x = raw - this.start;
    const y = this.b * x + this.z1;
    this.z1 = -2 * this.b * x - this.a1 * y + this.z2;
    this.z2 = this.b * x - this.a2 * y;

    return y;
  }
}

const newFilters = (): readonly [HighPass, HighPass, HighPass] => [new HighPass(), new HighPass(), new HighPass()];

export class Seismograph {
  threshold: number;
  private readonly onevent: Options['onevent'];
  private readonly onstart: Options['onstart'];
  private filters = newFilters();
  private bucket: { readonly slot: number; sum: Axes; count: number } | null = null;
  private lastTime: number | null = null;
  private began: number | null = null;
  private short = 0;
  private long: number | null = null;
  private before: Shake[] = [];
  private event: RunningEvent | null = null;

  constructor({ threshold = SENSITIVITY.medium, onevent, onstart }: Options = {}) {
    this.threshold = threshold;
    this.onevent = onevent;
    this.onstart = onstart;
  }

  private restart(): void {
    this.filters = newFilters();
    this.bucket = null;
    this.lastTime = null;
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
    this.bucket ??= { slot, sum: [0, 0, 0], count: 0 };
    const made: Shake[] = [];
    if (slot > this.bucket.slot) {
      const { sum, count } = this.bucket;
      const mean = mapAxes(sum, (value) => value / count);
      // A slot without a reading repeats the previous one, so the spacing stays even.
      for (let at = this.bucket.slot; at < slot; at += 1) {
        const sample = this.process(mean, at / RATE);
        if (sample) {
          made.push(sample);
        }
      }
      this.bucket = { slot, sum: [0, 0, 0], count: 0 };
    }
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
    this.long ??= size;
    this.short += (size - this.short) / (SHORT_SECONDS * RATE);
    if (this.event) {
      this.follow(this.event, sample, size);
    } else {
      this.before.push(sample);
      if (this.before.length > BEFORE_SECONDS * RATE) {
        this.before.shift();
      }
      if (size >= this.threshold && this.short > TRIGGER_RATIO * this.long && time - this.began > SETTLE_SECONDS + 1) {
        this.event = { samples: [...this.before], started: time, quietSince: null, background: this.long, peak: size };
        this.onstart?.();
      } else {
        this.long += (size - this.long) / (LONG_SECONDS * RATE);
      }
    }

    return sample;
  }

  private follow(event: RunningEvent, sample: Shake, size: number): void {
    event.samples.push(sample);
    event.peak = Math.max(event.peak, size);
    const quiet = this.short < Math.max(RELEASE_RATIO * event.background, this.threshold * 0.25);
    event.quietSince = quiet ? (event.quietSince ?? sample.time) : null;
    const tooLong = sample.time - event.started > LONGEST_SECONDS;
    if (tooLong || (event.quietSince !== null && sample.time - event.quietSince >= QUIET_SECONDS)) {
      if (tooLong) {
        // Something kept shaking, like a washing machine: from now on that is the background.
        this.long = this.short;
      }
      this.finish();
    }
  }

  /** Closes the running event, if any, and reports it. */
  finish(): void {
    const { event } = this;
    this.event = null;
    this.before = [];
    if (event) {
      const end = event.quietSince ?? last(event.samples)?.time ?? event.started;
      this.onevent?.({
        time: event.started,
        duration: Math.max(0.1, end - event.started),
        peak: event.peak,
        frequency: dominant(event.samples),
        samples: event.samples,
      });
    }
  }
}

/** Dominant frequency by zero crossings of the strongest axis, enough to tell a thud from a sway. */
function dominant(samples: readonly Shake[]): number {
  const energy = mapAxes([0, 0, 0], (_, axis) => samples.reduce((sum, { value }) => sum + value[axis] ** 2, 0));
  const axis = AXIS_ORDER.reduce((best, candidate) => (energy[candidate] > energy[best] ? candidate : best));
  const floor = Math.max(...samples.map(({ value }) => Math.abs(value[axis]))) * 0.1;
  const strong = samples.filter(({ value }) => Math.abs(value[axis]) > floor);
  let crossings = 0;
  let active = 0;
  strong.forEach((sample, index) => {
    const previous = strong[index - 1];
    if (previous && sample.time - previous.time < 1) {
      active += sample.time - previous.time;
      crossings += Math.sign(sample.value[axis]) === Math.sign(previous.value[axis]) ? 0 : 1;
    }
  });

  return active > 0 ? crossings / 2 / active : 0;
}

/** Movie-style quake: a small fast P wave, then the big S wave and a long fading tail. `peak` in m/s². */
export function syntheticQuake(peak: number, seconds: number): Axes {
  const wave = (start: number, rise: number, fade: number): number =>
    seconds < start ? 0 : (1 - Math.exp(-(seconds - start) / rise)) * Math.exp(-(seconds - start) / fade);
  const ripple = (frequency: number, phase: number): number =>
    Math.sin(2 * Math.PI * frequency * seconds + phase) * 0.6 +
    Math.sin(2 * Math.PI * frequency * 1.37 * seconds + phase * 2.1) * 0.4;
  const [p, s] = [wave(2, 0.2, 3) * 0.22, wave(7, 0.8, 5)];

  return [
    peak * (p * 0.5 * ripple(6, 0.4) + s * ripple(2.1, 1)),
    peak * (p * 0.4 * ripple(5, 2) + s * 0.8 * ripple(1.7, 3)),
    peak * (p * ripple(7, 1.2) + s * 0.55 * ripple(3.1, 0.2)),
  ];
}

export function toCsv(samples: readonly Shake[], offsetSeconds: number): string {
  const start = samples[0]?.time ?? 0;
  const rows = samples.map(
    ({ time, value }) =>
      `${new Date((time + offsetSeconds) * 1000).toISOString()},${(time - start).toFixed(2)},${value.map((part) => part.toFixed(4)).join(',')}`,
  );

  return ['utc,seconds,x_ms2,y_ms2,z_ms2', ...rows].join('\n');
}

/** Compact text for storage: thousandths of m/s². */
export function pack(samples: readonly Shake[]): string {
  return samples.map(({ value }) => value.map((part) => Math.round(part * 1000)).join(',')).join(';');
}

export function unpack(text: string): Shake[] {
  return text.split(';').map((row, index) => ({
    time: index / RATE,
    value: axesOf(row.split(',').map((part) => Number(part) / 1000)),
  }));
}
