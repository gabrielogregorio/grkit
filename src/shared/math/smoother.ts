import type { Vector } from './types';

/** Low-pass filter whose smoothing does not depend on the sampling rate. */
export class Smoother {
  private values: number[] | null = null;
  private lastSeconds = 0;

  constructor(private readonly timeConstantSeconds: number) {}

  add(values: Vector, seconds: number): number[] {
    if (this.values === null || seconds - this.lastSeconds > 2 || seconds < this.lastSeconds) {
      this.values = [...values];
    } else {
      const gain = 1 - Math.exp(-(seconds - this.lastSeconds) / this.timeConstantSeconds);
      this.values = this.values.map((old, axis) => old + ((values[axis] ?? 0) - old) * gain);
    }
    this.lastSeconds = seconds;

    return this.values;
  }
}
