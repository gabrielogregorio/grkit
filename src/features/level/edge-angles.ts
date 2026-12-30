import { DEGREES } from '@/shared/math/angles';
import type { Axes } from '@/shared/math/types';

export interface EdgeAngles {
  readonly deviation: number;
  readonly quadrant: number;
  readonly lean: number;
}

/** Standing tilt: deviation from the nearest edge, which edge is down, and lean toward the wall. */
export function edgeAngles([x, y, z]: Axes): EdgeAngles {
  const angle = Math.atan2(x, y) * DEGREES;
  const quadrant = Math.round(angle / 90);

  return {
    deviation: angle - quadrant * 90,
    quadrant: ((quadrant % 4) + 4) % 4,
    lean: Math.atan2(z, Math.hypot(x, y)) * DEGREES,
  };
}
