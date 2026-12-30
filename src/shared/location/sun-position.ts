import { DEGREES, normalizeDegrees } from '@/shared/math/angles';
import type { Coordinates } from '@/shared/math/types';

const DAY_MS = 86400000;
const EPOCH_TO_J2000_DAYS = 2440587.5 - 2451545;

/** Low precision formulas of the Astronomical Almanac, good to about a hundredth of a degree. */
export function sunPosition(
  moment: number,
  { latitude, longitude }: Coordinates,
): { readonly azimuth: number; readonly altitude: number } {
  const days = moment / DAY_MS + EPOCH_TO_J2000_DAYS;
  const anomaly = (357.528 + 0.9856003 * days) / DEGREES;
  const eclipticLongitude =
    (280.46 + 0.9856474 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) / DEGREES;
  const obliquity = (23.439 - 0.0000004 * days) / DEGREES;
  const rightAscension = Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLongitude), Math.cos(eclipticLongitude));
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const siderealDegrees = (18.697374558 + 24.06570982441908 * days) * 15 + longitude;
  const hourAngle = siderealDegrees / DEGREES - rightAscension;
  const parallel = latitude / DEGREES;
  const altitude = Math.asin(
    Math.sin(parallel) * Math.sin(declination) + Math.cos(parallel) * Math.cos(declination) * Math.cos(hourAngle),
  );
  const azimuth = Math.atan2(
    -Math.sin(hourAngle) * Math.cos(declination),
    Math.sin(declination) * Math.cos(parallel) - Math.cos(declination) * Math.sin(parallel) * Math.cos(hourAngle),
  );

  return { azimuth: normalizeDegrees(azimuth * DEGREES), altitude: altitude * DEGREES };
}
