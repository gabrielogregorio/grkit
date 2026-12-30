import { formatNumber } from '@/shared/format/format-number';
import { DEGREES } from '@/shared/math/angles';

export type SlopeUnit = 'degrees' | 'percent' | 'mm';

/** The slope without its sign, in the chosen unit. */
export function slopeText(degrees: number, unit: SlopeUnit): string {
  const slope = Math.tan(Math.abs(degrees) / DEGREES);
  switch (unit) {
    case 'percent':
      return `${formatNumber(slope * 100, 1)}%`;
    case 'mm':
      return `${formatNumber(slope * 1000)} mm/m`;
    case 'degrees':
      return `${formatNumber(Math.abs(degrees), 1)}°`;
  }
}
