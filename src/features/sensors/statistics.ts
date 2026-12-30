import { mean } from '@/shared/math/mean';
import type { Vector } from '@/shared/math/types';

export interface Statistics {
  readonly minimum: number;
  readonly maximum: number;
  readonly mean: number;
  readonly deviation: number;
}

export function statistics(values: Vector): Statistics | null {
  if (values.length === 0) {
    return null;
  }
  const middle = mean(values);

  return {
    minimum: Math.min(...values),
    maximum: Math.max(...values),
    mean: middle,
    deviation: Math.sqrt(mean(values.map((value) => (value - middle) ** 2))),
  };
}
