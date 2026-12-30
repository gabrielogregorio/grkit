import { native } from './native.ts';

/** Samples per second, fixed in AudioLab.java. */
export const MIC_RATE = 44100;
const FULL_SCALE = 32768;

export interface SoundBlock {
  readonly number: number;
  /** From -1 to 1. */
  readonly samples: Float64Array;
}

/** The newest block of sound: "number,sample,sample,...". Null before the first one. */
export function readMicrophone(): SoundBlock | null {
  const text = native.micRead();
  const split = text.indexOf(',');
  if (split < 0) {
    return null;
  }

  return {
    number: Number(text.slice(0, split)),
    samples: Float64Array.from(text.slice(split + 1).split(','), (value) => Number(value) / FULL_SCALE),
  };
}
