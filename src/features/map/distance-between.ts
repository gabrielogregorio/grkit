import { DEGREES, normalizeDegrees } from '@/shared/math/angles';
import type { Coordinates } from '@/shared/math/types';

const EARTH_RADIUS = 6371008.8;

/** Great-circle distance in meters and starting bearing in degrees. */
export function distanceBetween(
  from: Coordinates,
  to: Coordinates,
): { readonly meters: number; readonly bearing: number } {
  const [a, b] = [from.latitude / DEGREES, to.latitude / DEGREES];
  const turn = (to.longitude - from.longitude) / DEGREES;
  const half = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(turn / 2) ** 2;
  const bearing = Math.atan2(
    Math.sin(turn) * Math.cos(b),
    Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn),
  );

  return {
    meters: 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(half))),
    bearing: normalizeDegrees(bearing * DEGREES),
  };
}
