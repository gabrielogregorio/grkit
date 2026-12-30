import { AXIS_ORDER } from '@/shared/math/axes';
import { powerSpectrum } from '@/shared/math/power-spectrum';
import type { Axes } from '@/shared/math/types';

export const VIBRATION_SAMPLES = 512;
/** Under this it is the hand, not the machine. */
const LOWEST_HERTZ = 2;
const STILL_RMS = 0.03;

export interface Vibration {
  readonly bins: readonly number[];
  /** Hertz of each bin. */
  readonly width: number;
  readonly frequency: number;
  readonly rms: number;
}

export function analyseVibration(samples: readonly Axes[], sampleRate: number): Vibration {
  const window = samples.slice(0, VIBRATION_SAMPLES);
  const spectra = AXIS_ORDER.map((axis) => powerSpectrum(window.map((vector) => vector[axis])));
  const bins = Array.from({ length: VIBRATION_SAMPLES / 2 }, (_, index) =>
    spectra.reduce((sum, spectrum) => sum + (spectrum[index] ?? 0), 0),
  );
  const width = sampleRate / VIBRATION_SAMPLES;
  const counted = bins.slice(Math.ceil(LOWEST_HERTZ / width));
  const strongest = bins.length - counted.length + counted.indexOf(Math.max(...counted));

  return { bins, width, frequency: strongest * width, rms: Math.sqrt(counted.reduce((sum, power) => sum + power, 0)) };
}

export const isShaking = ({ rms }: Vibration): boolean => rms > STILL_RMS;

export function feelingOf(rms: number): string {
  if (rms < STILL_RMS) {
    return 'Parado';
  }
  if (rms < 0.3) {
    return 'Leve';
  }

  return rms < 2 ? 'Bem perceptível' : 'Forte';
}
