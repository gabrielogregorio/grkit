import type { ChartPoint } from '@/shared/chart/chart-history';
import type { Coordinates } from '@/shared/math/types';
import { nativePhone } from '@/shared/phone/native-phone';

export interface TripPoint extends Coordinates {
  /** NaN when the GPS did not give it. */
  readonly altitude: number;
  readonly speed: number;
}

const MOST_POINTS = 1200;

/** Rows of "time,latitude,longitude,altitude,speed,...". */
export function readTripPoints(id: string): TripPoint[] {
  return nativePhone
    .tripPoints(id, MOST_POINTS)
    .split('\n')
    .filter(Boolean)
    .map((row) => {
      const [, latitude = 0, longitude = 0, altitude = '', speed = 0] = row.split(',');

      return {
        latitude: Number(latitude),
        longitude: Number(longitude),
        altitude: altitude === '' ? NaN : Number(altitude),
        speed: Number(speed),
      };
    });
}

/** One value after the other, for a chart where the order is the time. */
export function inOrder(values: readonly number[]): ChartPoint[] {
  return values.map((value, time) => ({ time, values: [value] }));
}
