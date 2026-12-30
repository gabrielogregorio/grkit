import { formatNumber } from '@/shared/format/format-number';
import type { sunPosition } from '@/shared/location/sun-position';

export function sunText(sun: ReturnType<typeof sunPosition> | null): string {
  if (sun === null) {
    return 'sem posição';
  }

  return sun.altitude > 0
    ? `${formatNumber(sun.azimuth)}° / ${formatNumber(sun.altitude)}° alt.`
    : 'abaixo do horizonte';
}
