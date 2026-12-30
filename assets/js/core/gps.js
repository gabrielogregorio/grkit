// Speed reading shared by the speedometer and the windshield display.
export const UNITS = { kmh: ['km/h', 3.6, 1000, 'km'], mph: ['mph', 2.236936, 1609.344, 'mi'], knots: ['nós', 1.943844, 1852, 'mn'], ms: ['m/s', 1, 1000, 'km'] };
export const STALE_MS = 4000;
const STILL_MS = 0.5;

/** Speed in m/s, or null without a recent fix: an old number must never look current. */
export function currentSpeed({ fix } = {}) {
  if (!fix || fix.ageMs > STALE_MS || fix.speed === null) {
    return null;
  }

  return fix.speed < STILL_MS ? 0 : fix.speed;
}

const [DARK_LUX, DAY_LUX, NIGHT_LEVEL] = [3, 1000, 0.25];

/** Screen level for the windshield: glass reflects about a tenth of the light, so night never goes near zero. */
export function windshieldBrightness(lux) {
  const position = Math.log(Math.max(DARK_LUX, lux) / DARK_LUX) / Math.log(DAY_LUX / DARK_LUX);

  return NIGHT_LEVEL + (1 - NIGHT_LEVEL) * Math.min(1, position);
}
