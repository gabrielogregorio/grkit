import type { Vector } from '@/shared/math/types';

/** Keeps only the newest values, for a line that is read a few times per second. */
export class LatestValues {
  private values: Vector = [];

  keep(values: Vector): void {
    this.values = values;
  }

  view(): Vector {
    return this.values;
  }
}
