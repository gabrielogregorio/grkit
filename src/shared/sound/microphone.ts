import { nativePhone } from '@/shared/phone/native-phone';

/** Samples per second, fixed in the native module. */
export const MIC_RATE = 44100;
export const BLOCK_SAMPLES = 2048;
const FULL_SCALE = 32768;

export interface SoundBlock {
  readonly number: number;
  /** From -1 to 1. */
  readonly samples: Float64Array;
}

/** The newest block of sound, or null when it is still the one already read. */
export function readMicrophone(lastNumber: number): SoundBlock | null {
  const text = nativePhone.micRead();
  const split = text.indexOf(',');
  const number = Number(text.slice(0, split));
  if (split < 0 || number === lastNumber) {
    return null;
  }

  return {
    number,
    samples: Float64Array.from(text.slice(split + 1).split(','), (value) => Number(value) / FULL_SCALE),
  };
}
