import type { Point } from '@/shared/math/types';

/**
 * Two readings on the same spot, the second with the phone turned 180 degrees: the surface slope
 * changes sign and the phone's own error (sensor bias, camera bump) does not, so the mean is the error.
 */
export function turnaroundOffset(first: Point, second: Point): Point {
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
}
