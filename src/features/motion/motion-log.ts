import { ChartHistory } from '@/shared/chart/chart-history';
import { axesOf } from '@/shared/math/axes';
import { GRAVITY } from '@/shared/math/gravity';
import { Smoother } from '@/shared/math/smoother';
import type { Axes, Point } from '@/shared/math/types';
import { VIBRATION_SAMPLES, analyseVibration, type Vibration } from './vibration';

export const CHART_SECONDS = 8;
const TRAIL_POINTS = 240;
const CSV_HEADER = 'time_s,x_ms2,y_ms2,z_ms2';

/** Everything the accelerometer page measures. In g, except the axes, in m/s². */
export class MotionLog {
  private readonly axes = new ChartHistory(CHART_SECONDS);
  private readonly totals = new ChartHistory(CHART_SECONDS);
  private readonly smoother = new Smoother(0.06);
  private vector: Axes = [0, 0, 0];
  private total = 0;
  private peak = 0;
  private rate = 0;
  private arrived = 0;
  private rateStart: number | null = null;
  private samples: Axes[] = [];
  private vibration: Vibration | null = null;
  private force: Point = { x: 0, y: 0 };
  private forcePeak = 0;
  private trail: Point[] = [];
  private recording: string[] | null = null;

  read(vector: Axes, seconds: number): void {
    this.countRate(seconds);
    this.vector = vector;
    this.total = Math.hypot(...vector) / GRAVITY;
    this.peak = Math.max(this.peak, this.total);
    this.axes.add(seconds, vector);
    this.totals.add(seconds, [this.total]);
    this.recording?.push([seconds.toFixed(4), ...vector].join(','));
    this.samples.push(vector);
    if (this.samples.length >= VIBRATION_SAMPLES) {
      this.vibration = this.rate > 0 ? analyseVibration(this.samples, this.rate) : null;
      this.samples = this.samples.slice(VIBRATION_SAMPLES / 2);
    }
  }

  private countRate(seconds: number): void {
    this.arrived += 1;
    this.rateStart ??= seconds;
    if (seconds - this.rateStart >= 1) {
      this.rate = this.arrived / (seconds - this.rateStart);
      this.arrived = 0;
      this.rateStart = seconds;
    }
  }

  /** Acceleration without gravity. */
  readForce(vector: Axes, seconds: number): void {
    const [x, y] = axesOf(this.smoother.add(vector, seconds));
    this.force = { x: x / GRAVITY, y: y / GRAVITY };
    this.forcePeak = Math.max(this.forcePeak, Math.hypot(this.force.x, this.force.y));
    this.trail = [...this.trail, this.force].slice(-TRAIL_POINTS);
  }

  resetPeak(): void {
    this.peak = 0;
  }

  resetForce(): void {
    this.forcePeak = 0;
    this.trail = [];
  }

  startRecording(): void {
    this.recording = [CSV_HEADER];
  }

  stopRecording(): string {
    const csv = (this.recording ?? []).join('\n');
    this.recording = null;

    return csv;
  }

  view() {
    return {
      vector: this.vector,
      total: this.total,
      peak: this.peak,
      rate: this.rate,
      axes: this.axes.view(),
      totals: this.totals.view(),
      force: this.force,
      forcePeak: this.forcePeak,
      trail: this.trail,
      vibration: this.vibration,
      recording: this.recording !== null,
    };
  }
}

export type MotionView = ReturnType<MotionLog['view']>;
