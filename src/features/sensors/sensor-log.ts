import { ChartHistory } from '@/shared/chart/chart-history';
import { at } from '@/shared/math/at';
import type { Vector } from '@/shared/math/types';
import type { Sensor } from '@/shared/phone/answers';
import { subscribe } from '@/shared/phone/sensor-stream';
import { CONTINUOUS } from './sensor-facts';
import { kindOf } from './sensor-kind';
import { statistics } from './statistics';

const FASTEST_HERTZ = 1000;
const ON_CHANGE_HERTZ = 10;
/** Readings behind the summary. */
const KEPT = 600;
/** More points than this in the chart only cost drawing time. */
const CHART_POINTS = 400;

/** Everything one sensor says while its page is open. */
export class SensorLog {
  readonly fast: boolean;
  readonly seconds: number;
  private readonly chart: ChartHistory;
  private readonly axes: readonly string[];
  private readings: { readonly time: number; readonly first: number }[] = [];
  private latest: Vector | null = null;
  private accuracy: number | null = null;
  private accepted = true;
  private charted = -Infinity;
  private rows: string[] | null = null;

  constructor(private readonly sensor: Sensor) {
    this.fast = sensor.mode === CONTINUOUS;
    this.seconds = this.fast ? 8 : 30;
    this.chart = new ChartHistory(this.seconds);
    this.axes = kindOf(sensor).axes;
  }

  listen(): () => void {
    const { accepted, unsubscribe } = subscribe(
      this.sensor,
      this.fast ? FASTEST_HERTZ : ON_CHANGE_HERTZ,
      (values, seconds, accuracy) => this.read(values, seconds, accuracy),
    );
    this.accepted = accepted;

    return unsubscribe;
  }

  startRecording(): void {
    this.rows = [`time_s,${this.axes.map((axis) => axis.toLowerCase()).join(',')}`];
  }

  /** The recording as CSV. */
  stopRecording(): string {
    const text = (this.rows ?? []).join('\n');
    this.rows = null;

    return text;
  }

  view() {
    const { readings } = this;
    const span = (readings.at(-1)?.time ?? 0) - (readings[0]?.time ?? 0);

    return {
      accepted: this.accepted,
      accuracy: this.accuracy,
      latest: this.latest,
      points: this.chart.view(),
      rate: readings.length > 2 && span > 0 ? (readings.length - 1) / span : null,
      summary: statistics(readings.map(({ first }) => first)),
    };
  }

  private read(values: Vector, seconds: number, accuracy: number): void {
    const shown = values.slice(0, this.axes.length);
    this.latest = shown;
    this.accuracy = accuracy;
    this.readings.push({ time: seconds, first: at(values, 0) });
    if (this.readings.length > KEPT) {
      this.readings = this.readings.slice(-KEPT / 2);
    }
    if (seconds - this.charted >= this.seconds / CHART_POINTS || seconds < this.charted) {
      this.charted = seconds;
      this.chart.add(seconds, shown);
    }
    this.rows?.push([seconds.toFixed(4), ...shown].join(','));
  }
}
