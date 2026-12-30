import { ChartHistory } from '@/shared/chart/chart-history';
import { powerSpectrum } from '@/shared/math/power-spectrum';
import { MIC_RATE } from '@/shared/sound/microphone';
import type { MicSource } from '@/shared/sound/use-microphone';
import { levelInAir } from './sound-level';

export const CHART_SECONDS = 30;

/** Level, peak and mean since the last reset. */
export class LevelLog {
  private readonly history = new ChartHistory(CHART_SECONDS);
  private bins: Float64Array | null = null;
  private level = 0;
  private peak = 0;
  private energy = 0;
  private blocks = 0;

  hear(samples: Float64Array, source: MicSource, correction: number, seconds: number): void {
    this.bins = powerSpectrum(samples);
    this.level = Math.max(0, levelInAir(this.bins, MIC_RATE, source) + correction);
    this.peak = Math.max(this.peak, this.level);
    this.energy += 10 ** (this.level / 10);
    this.blocks += 1;
    this.history.add(seconds, [this.level]);
  }

  reset(): void {
    this.peak = 0;
    this.energy = 0;
    this.blocks = 0;
    this.history.clear();
  }

  view() {
    const heard = this.blocks > 0;

    return {
      level: heard ? this.level : null,
      peak: heard ? this.peak : null,
      /** Equivalent level: the steady sound with the same energy. */
      mean: heard ? 10 * Math.log10(this.energy / this.blocks) : null,
      strongest: this.bins && (this.bins.indexOf(Math.max(...this.bins)) * MIC_RATE) / (this.bins.length * 2),
      bins: this.bins,
      points: this.history.view(),
    };
  }
}
