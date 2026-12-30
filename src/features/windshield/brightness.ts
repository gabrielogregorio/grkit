import { clamp } from '@/shared/math/angles';
import type { WindshieldOptions } from './settings';

const [DARK_LUX, DAY_LUX, NIGHT_LEVEL] = [3, 1000, 0.25];

/** Glass reflects about a tenth of the light, so even at night the screen never goes near zero. */
export function brightnessFor(lux: number): number {
  const position = Math.log(Math.max(DARK_LUX, lux) / DARK_LUX) / Math.log(DAY_LUX / DARK_LUX);

  return NIGHT_LEVEL + (1 - NIGHT_LEVEL) * clamp(position, 0, 1);
}

export function wantedBrightness(light: WindshieldOptions['light'], lux: number | null): number {
  if (light === 'night') {
    return NIGHT_LEVEL;
  }

  return light === 'max' || lux === null ? 1 : brightnessFor(lux);
}
