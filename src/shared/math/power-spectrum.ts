import { fourier } from './fourier';

export type Samples = readonly number[] | Float64Array;

const HANN_POWER = 0.375;

/** One-sided mean-square power per bin, Hann windowed, mean removed. The bins add up to the signal power. */
export function powerSpectrum(samples: Samples): Float64Array {
  const size = samples.length;
  let sum = 0;
  for (const value of samples) {
    sum += value;
  }
  const mean = sum / size;
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  for (let i = 0; i < size; i += 1) {
    real[i] = ((samples[i] ?? 0) - mean) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  }
  fourier(real, imaginary);
  const bins = new Float64Array(size / 2);
  for (let i = 1; i < size / 2; i += 1) {
    bins[i] = (2 * ((real[i] ?? 0) ** 2 + (imaginary[i] ?? 0) ** 2)) / (size * size * HANN_POWER);
  }

  return bins;
}
