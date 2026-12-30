import { formatNumber } from '@/shared/format/format-number';
import { axesOf, mapAxes } from '@/shared/math/axes';
import type { Axes, Vector } from '@/shared/math/types';

const EMPTY: Axes = [Infinity, Infinity, Infinity];

/** How far each axis of a sensor has gone. */
export class AxisRange {
  private low = EMPTY;
  private high = mapAxes(EMPTY, (value) => -value);
  private latest: Axes | null = null;

  add(values: Vector): void {
    const axes = axesOf(values);
    this.latest = axes;
    this.low = mapAxes(this.low, (value, axis) => Math.min(value, axes[axis]));
    this.high = mapAxes(this.high, (value, axis) => Math.max(value, axes[axis]));
  }

  /** Passes when every axis has varied at least `span`. */
  view(span: number, unit: string): { readonly reading: string; readonly passed: string | null } {
    if (this.latest === null) {
      return { reading: '...', passed: null };
    }
    const varied = mapAxes(this.high, (value, axis) => value - this.low[axis]);
    const list = (axes: Axes, separator: string): string =>
      `${axes.map((value) => formatNumber(value, 1)).join(separator)} ${unit}`;

    return {
      reading: list(this.latest, '  '),
      passed: varied.every((value) => value >= span) ? `variou ${list(varied, ' / ')}` : null,
    };
  }
}
