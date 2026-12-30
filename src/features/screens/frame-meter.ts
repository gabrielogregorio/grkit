import { formatNumber } from '@/shared/format/format-number';
import { mean } from '@/shared/math/mean';

const KEPT = 240;
const ENOUGH = 30;
const LATE = 1.6;

/** Counts the frames of the screen and the ones that came late. */
export class FrameMeter {
  private intervals: number[] = [];
  private last: number | null = null;

  tick(milliseconds: number): void {
    if (this.last !== null) {
      this.intervals = [...this.intervals, milliseconds - this.last].slice(-KEPT);
    }
    this.last = milliseconds;
  }

  /** Null while there are too few frames to tell. */
  summary(): string | null {
    const { intervals } = this;
    if (intervals.length < ENOUGH) {
      return null;
    }
    const usual = mean(intervals);
    const late = intervals.filter((interval) => interval > usual * LATE).length;

    return `${formatNumber(1000 / usual)} quadros por segundo, ${late} ${late === 1 ? 'atrasado' : 'atrasados'} nos últimos ${intervals.length}`;
  }
}
