import type { Vector } from '@/shared/math/types';

export interface ChartPoint {
  readonly time: number;
  readonly values: Vector;
}

/** The last seconds of one or more series that share a clock. */
export class ChartHistory {
  private points: ChartPoint[] = [];

  constructor(readonly seconds: number) {}

  clear(): void {
    this.points = [];
  }

  add(time: number, values: Vector): void {
    if (time < (this.points.at(-1)?.time ?? time)) {
      this.points = [];
    }
    this.points.push({ time, values });
    if ((this.points[0]?.time ?? time) < time - this.seconds * 1.5) {
      this.points = this.view();
    }
  }

  view(): ChartPoint[] {
    const end = this.points.at(-1)?.time ?? 0;

    return this.points.filter((point) => point.time >= end - this.seconds);
  }
}
