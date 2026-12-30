import { ChartHistory } from '@/shared/chart/chart-history';

export const CHART_SECONDS = 30;

/**
 * Lowest, highest and mean light since the last reset. The sensor only reports changes,
 * so the last value is repeated at a fixed pace: the time axis and the mean stay honest.
 */
export class LightLog {
  private readonly history = new ChartHistory(CHART_SECONDS);
  private latest: number | null = null;
  private low = Infinity;
  private high = 0;
  private sum = 0;
  private count = 0;

  read(lux: number): void {
    this.latest = lux;
  }

  tick(seconds: number): void {
    if (this.latest === null) {
      return;
    }
    this.history.add(seconds, [this.latest]);
    this.low = Math.min(this.low, this.latest);
    this.high = Math.max(this.high, this.latest);
    this.sum += this.latest;
    this.count += 1;
  }

  reset(): void {
    this.low = Infinity;
    this.high = 0;
    this.sum = 0;
    this.count = 0;
  }

  view() {
    const counted = this.count > 0;

    return {
      lux: this.latest,
      low: counted ? this.low : null,
      high: counted ? this.high : null,
      mean: counted ? this.sum / this.count : null,
      points: this.history.view(),
    };
  }
}
