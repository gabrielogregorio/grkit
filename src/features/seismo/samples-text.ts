import { axesOf } from '@/shared/math/axes';
import { RATE, type Shake } from './shake';

/** Compact text for storage: thousandths of m/s². */
export function pack(samples: readonly Shake[]): string {
  return samples.map(({ value }) => value.map((part) => Math.round(part * 1000)).join(',')).join(';');
}

export function unpack(text: string): Shake[] {
  return text
    .split(';')
    .filter(Boolean)
    .map((row, index) => ({
      time: index / RATE,
      value: axesOf(row.split(',').map((part) => Number(part) / 1000)),
    }));
}

/** `clock` is what to add to the time of the samples to have the seconds of the wall clock. */
export function samplesCsv(samples: readonly Shake[], clock: number): string {
  const start = samples[0]?.time ?? 0;
  const rows = samples.map(({ time, value }) =>
    [
      new Date((time + clock) * 1000).toISOString(),
      (time - start).toFixed(2),
      ...value.map((part) => part.toFixed(4)),
    ].join(','),
  );

  return ['utc,seconds,x_ms2,y_ms2,z_ms2', ...rows].join('\n');
}
