import type { Lap } from './laps';

const seconds = (milliseconds: number): string => (milliseconds / 1000).toFixed(2);

export function lapsCsv(laps: readonly Lap[]): string {
  const rows = laps.map(({ number, duration, mark }) => `${number},${seconds(duration)},${seconds(mark)}`);

  return ['volta,tempo_s,acumulado_s', ...rows].join('\n');
}
