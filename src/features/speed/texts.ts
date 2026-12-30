import { formatNumber } from '@/shared/format/format-number';
import type { SpeedScale } from '@/shared/location/speed';

export function speedText(metersPerSecond: number, { factor, name }: SpeedScale, digits = 0): string {
  return `${formatNumber(metersPerSecond * factor, digits)} ${name}`;
}

export function distanceText(meters: number, { longMeters, longName }: SpeedScale): string {
  return `${formatNumber(meters / longMeters, meters < 100000 ? 2 : 1)} ${longName}`;
}

export function secondsText(seconds: number | null): string {
  return seconds ? `${formatNumber(seconds, 1)} s` : '-';
}

export function tripName(id: string, dateStyle: 'medium' | 'long'): string {
  return new Date(Number(id)).toLocaleString('pt-BR', { dateStyle, timeStyle: 'short' });
}
