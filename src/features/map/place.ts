import { formatNumber } from '@/shared/format/format-number';
import { fresh } from '@/shared/location/fresh';
import { placeSource, type Place } from '@/shared/location/last-place';
import { cardinal } from '@/shared/math/cardinal';
import type { Coordinates } from '@/shared/math/types';
import type { GpsState } from '@/shared/phone/answers';
import { distanceBetween } from './distance-between';
import type { Mark } from './draw-marks';

/** The best position the phone has now: a fresh GPS fix, or else the approximate one. */
export function currentPlace({ fix, rough }: Pick<GpsState, 'fix' | 'rough'>): Place | null {
  const current = fresh(fix);
  if (current) {
    const { latitude, longitude, altitude, accuracy } = current;

    return { latitude, longitude, altitude: altitude ?? 0, accuracy, source: 'gps' };
  }

  return rough && { ...rough, altitude: 0, source: 'network' };
}

export function pinAt({ latitude, longitude }: Coordinates): Place {
  return { latitude, longitude, altitude: 0, accuracy: null, source: 'map' };
}

export function marksOf(me: Place | null, pin: Place | null): Mark[] {
  return [
    ...(me ? [{ ...me, kind: me.source === 'gps' ? ('me' as const) : ('rough' as const) }] : []),
    ...(pin ? [{ ...pin, kind: 'pin' as const }] : []),
  ];
}

function distanceText(meters: number): string {
  return meters < 1000 ? `${formatNumber(meters)} m` : `${formatNumber(meters / 1000, meters < 100000 ? 1 : 0)} km`;
}

export function describePlace(me: Place | null, pin: Place | null): string {
  const chosen = pin ?? me;
  if (!chosen) {
    return 'Sem posição ainda. Toque no mapa ou busque uma cidade.';
  }
  const position = `${chosen.latitude.toFixed(5)}, ${chosen.longitude.toFixed(5)}`;
  if (pin && me) {
    const { meters, bearing } = distanceBetween(me, pin);

    return `${position}. A ${distanceText(meters)} de você, ${formatNumber(bearing)}° ${cardinal(bearing)}`;
  }
  const margin = chosen.accuracy === null ? '' : `, ± ${formatNumber(chosen.accuracy)} m`;

  return `${position}, ${placeSource(chosen)}${margin}`;
}
