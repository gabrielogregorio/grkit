import { formatNumber } from '@/shared/format/format-number';
import { currentSpeed, type SpeedScale } from '@/shared/location/speed';
import { cardinal } from '@/shared/math/cardinal';
import type { GpsState } from '@/shared/phone/answers';

interface Extras {
  readonly details: boolean;
  readonly hot: boolean;
  readonly now: Date;
  readonly scale: SpeedScale;
}

/** The small line under the speed. */
export function detailsOf(
  { fix, trip, permission, enabled }: GpsState,
  { details, hot, now, scale }: Extras,
): string[] {
  const speed = currentSpeed(fix);
  const parts: string[] = [];
  if (speed === null) {
    parts.push(permission && enabled ? 'sem sinal de GPS' : 'localização desligada');
  } else if (details) {
    if (speed > 0 && fix?.bearing != null) {
      parts.push(cardinal(fix.bearing));
    }
    parts.push(now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    if (trip) {
      parts.push(`${formatNumber(trip.distance / scale.longMeters, 1)} ${scale.longName}`);
    }
  }

  return hot ? [...parts, 'celular quente'] : parts;
}
