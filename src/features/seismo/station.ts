import { mapAxes } from '@/shared/math/axes';
import type { Axes } from '@/shared/math/types';
import { nativePhone } from '@/shared/phone/native-phone';
import { Drum } from './drum';
import { quakeStore } from './quake-store';
import { SENSITIVITY, Seismograph, type QuakeRecord } from './seismograph';
import type { Quake, SeismoOptions } from './settings';
import { AXES, RATE, type Shake } from './shake';
import { QUAKE_SECONDS, syntheticQuake } from './synthetic-quake';

const KEPT_SECONDS = 600;
export const NEEDLE_SECONDS = 15;
/** After the simulation, while the machine still settles, an event is still part of it. */
const TAIL_SECONDS = 5;
const SMALLEST_SPAN = 0.05;
const [WIDEN, NARROW] = [0.45, 0.04];

/** The whole instrument: readings come in, records are kept, and the screen takes a view of it. */
export class Station {
  private readonly drum = new Drum();
  private readonly machine = new Seismograph({
    onStart: () => this.warn(),
    onRecord: (record) => this.keep(record),
  });
  private recent: Shake[] = [];
  private span = SMALLEST_SPAN;
  /** From the clock of the sensor to the wall clock, in seconds. */
  private clock: number | null = null;
  private quake: { readonly peak: number; start: number | null } | null = null;
  private quakeEnded = -Infinity;
  private highest = 0;
  private last: Quake | null = null;

  constructor(private options: SeismoOptions) {}

  setOptions(options: SeismoOptions): void {
    this.options = options;
    this.machine.threshold = SENSITIVITY[options.sensitivity];
  }

  private warn(): void {
    if (this.options.alarm) {
      nativePhone.playTone(700, 1100, 350, 'both', false);
    }
  }

  private keep({ time, duration, peak, frequency, samples }: QuakeRecord): void {
    const simulated = this.quake !== null || time < this.quakeEnded;
    this.last = { id: Math.round((time + (this.clock ?? 0)) * 1000), duration, peak, frequency, simulated };
    quakeStore.keep(this.last, samples);
  }

  simulate(peak: number): void {
    this.quake = { peak, start: null };
  }

  resetPeak(): void {
    this.highest = 0;
  }

  close(): void {
    this.machine.finish();
  }

  read(vector: Axes, time: number): void {
    const clock = (this.clock ??= Date.now() / 1000 - time);
    for (const sample of this.machine.add(this.shaken(vector, time), time)) {
      this.recent.push(sample);
      this.highest = Math.max(this.highest, Math.hypot(...sample.value));
      this.drum.add(sample, AXES[this.options.axis].index, clock);
    }
    if (this.recent.length > (KEPT_SECONDS + 30) * RATE) {
      this.recent = this.recent.slice(-KEPT_SECONDS * RATE);
    }
  }

  private shaken(vector: Axes, time: number): Axes {
    if (!this.quake) {
      return vector;
    }
    this.quake.start ??= time;
    const elapsed = time - this.quake.start;
    const shake = syntheticQuake(this.quake.peak, elapsed);
    if (elapsed > QUAKE_SECONDS) {
      this.quake = null;
      this.quakeEnded = time + TAIL_SECONDS;
      this.highest = 0;
    }

    return mapAxes(vector, (part, axis) => part + shake[axis]);
  }

  /** The last ten minutes, with what turns their time into the wall clock. */
  recording(): { readonly samples: readonly Shake[]; readonly clock: number } {
    return { samples: this.recent, clock: this.clock ?? 0 };
  }

  view() {
    const latest = this.recent.slice(-NEEDLE_SECONDS * RATE);
    const { index } = AXES[this.options.axis];
    const reach = Math.max(SMALLEST_SPAN, ...latest.map(({ value }) => Math.abs(value[index]))) * 1.15;
    this.span += (reach - this.span) * (reach > this.span ? WIDEN : NARROW);

    return {
      latest,
      rows: this.drum.rows,
      span: this.span,
      now: Math.max(0, ...latest.slice(-RATE / 2).map(({ value }) => Math.hypot(...value))),
      highest: this.highest,
      ready: this.machine.ready,
      shaking: this.machine.shaking,
      simulating: this.quake !== null,
      last: this.last,
    };
  }
}

export type StationView = ReturnType<Station['view']>;
