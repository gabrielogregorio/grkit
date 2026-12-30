// Speed reading shared by the speedometer and the windshield display.
import type { Fix } from './answers.ts';
import type { Settings } from './settings.ts';

export type SpeedUnit = Settings['speedUnit'];
export interface SpeedScale {
  readonly name: string;
  /** From m/s. */
  readonly factor: number;
  /** The distance that goes with it, in meters. */
  readonly longMeters: number;
  readonly longName: string;
}
export const SPEED_SCALES: Readonly<Record<SpeedUnit, SpeedScale>> = {
  kmh: { name: 'km/h', factor: 3.6, longMeters: 1000, longName: 'km' },
  mph: { name: 'mph', factor: 2.236936, longMeters: 1609.344, longName: 'mi' },
  knots: { name: 'nós', factor: 1.943844, longMeters: 1852, longName: 'mn' },
  ms: { name: 'm/s', factor: 1, longMeters: 1000, longName: 'km' },
};
export const SPEED_UNITS = ['kmh', 'mph', 'knots', 'ms'] as const satisfies readonly SpeedUnit[];
const STALE_MS = 4000;
const STILL_MS = 0.5;

/** The same position, or null when it is old. */
export function fresh<T extends { readonly ageMs: number }>(fix: T | null): T | null {
  return fix && fix.ageMs <= STALE_MS ? fix : null;
}

/** Speed in m/s, or null without a recent fix: an old number must never look current. */
export function currentSpeed(fix: Pick<Fix, 'ageMs' | 'speed'> | null): number | null {
  const speed = fresh(fix)?.speed ?? null;

  return speed !== null && speed < STILL_MS ? 0 : speed;
}

const [DARK_LUX, DAY_LUX, NIGHT_LEVEL] = [3, 1000, 0.25];

/** Screen level for the windshield: glass reflects about a tenth of the light, so night never goes near zero. */
export function windshieldBrightness(lux: number): number {
  const position = Math.log(Math.max(DARK_LUX, lux) / DARK_LUX) / Math.log(DAY_LUX / DARK_LUX);

  return NIGHT_LEVEL + (1 - NIGHT_LEVEL) * Math.min(1, position);
}
