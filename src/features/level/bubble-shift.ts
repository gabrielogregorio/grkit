import type { Point } from '@/shared/math/types';

/** Bubble position from -1 to 1, stopped at the rim in the same direction when the tilt is past the range. */
export function bubbleShift(x: number, y: number, range: number): Point {
  const scale = Math.max(range, Math.hypot(x, y));

  return { x: x / scale, y: y / scale };
}
