import { DEGREES, clamp } from '@/shared/math/angles';
import type { Coordinates, Point } from '@/shared/math/types';

const LAST_PARALLEL = 85.0511;

/** Web Mercator, the projection of the map tiles, from 0 to 1 on both axes. */
export function toMercator({ latitude, longitude }: Coordinates): Point {
  const sine = Math.sin(clamp(latitude, -LAST_PARALLEL, LAST_PARALLEL) / DEGREES);

  return { x: longitude / 360 + 0.5, y: 0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI) };
}

export function fromMercator({ x, y }: Point): Coordinates {
  return { latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * DEGREES, longitude: (x - 0.5) * 360 };
}
