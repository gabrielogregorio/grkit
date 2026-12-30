import { DEGREES } from '@/shared/math/angles';
import type { Axes, Point } from '@/shared/math/types';

/** Lying-down tilt: how much the right edge (x) and the top edge (y) are raised. */
export function surfaceAngles([x, y, z]: Axes): Point {
  return { x: Math.atan2(x, Math.hypot(y, z)) * DEGREES, y: Math.atan2(y, Math.hypot(x, z)) * DEGREES };
}
