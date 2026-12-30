import * as z from 'zod';
import type { Fix } from '@/shared/phone/answers';
import { defineSetting } from '@/shared/settings/define-setting';
import { fresh } from './fresh';

const Unit = z.enum(['kmh', 'mph', 'knots', 'ms']);
export type SpeedUnit = z.infer<typeof Unit>;
export const SPEED_UNITS = Unit.options;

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

export const speedUnitSetting = defineSetting('speedUnit', Unit.catch('kmh'));
/** In the chosen unit. Zero means no limit. */
export const speedLimitSetting = defineSetting('speedLimit', z.number().catch(0));

/** Under this the GPS is only trembling. */
const STILL = 0.5;

/** Speed in m/s, or null without a recent fix. */
export function currentSpeed(fix: Pick<Fix, 'ageMs' | 'speed'> | null): number | null {
  const speed = fresh(fix)?.speed ?? null;

  return speed !== null && speed < STILL ? 0 : speed;
}
