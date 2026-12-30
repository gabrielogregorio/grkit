import { relativeLevel } from '@/shared/sound/relative-level';
import type { MicSource } from '@/shared/sound/use-microphone';

// Android CDD: 94 dB SPL reads RMS 520 on the unprocessed source; 90 dB SPL reads RMS 2500 on the voice source.
const FULL_SCALE_DB: Readonly<Record<MicSource, number>> = {
  unprocessed: 94 - 20 * Math.log10(520 / 32768),
  voice: 90 - 20 * Math.log10(2500 / 32768),
};

/** Estimated dBA, from the sensitivity Android asks of every microphone. */
export function levelInAir(bins: Float64Array, sampleRate: number, source: MicSource): number {
  return relativeLevel(bins, sampleRate) + FULL_SCALE_DB[source];
}
