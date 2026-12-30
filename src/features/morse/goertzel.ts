import { at } from '@/shared/math/at';

/** Power of one frequency, in the same scale as powerSpectrum. */
export function goertzel(samples: Float64Array, from: number, size: number, frequency: number): number {
  const factor = 2 * Math.cos(2 * Math.PI * frequency);
  let [before, last, total] = [0, 0, 0];
  for (let i = 0; i < size; i += 1) {
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
    total += window;
    const next = at(samples, from + i) * window + factor * last - before;
    before = last;
    last = next;
  }

  return (2 * (last * last + before * before - factor * last * before)) / (total * total) + 1e-14;
}
