import { MIC_RATE } from '@/shared/sound/microphone';
import { detectPitch } from './detect-pitch';
import type { Heard } from './draw-tuner';
import { nearestNote } from './nearest-note';

/** Blocks without a note before the tuner lets the last one go. */
const PATIENCE = 12;
const NEEDLE_PULL = 0.35;

export class Tuner {
  private frequency: number | null = null;
  private missed = 0;
  private cents = 0;

  hear(samples: Float64Array): void {
    const found = detectPitch(samples, MIC_RATE);
    this.missed = found === null ? this.missed + 1 : 0;
    if (found !== null || this.missed > PATIENCE) {
      this.frequency = found;
    }
  }

  /** One frame of the needle. */
  view(reference: number): { readonly heard: Heard | null; readonly cents: number } {
    const heard =
      this.frequency === null ? null : { note: nearestNote(this.frequency, reference), frequency: this.frequency };
    this.cents += ((heard?.note.cents ?? 0) - this.cents) * NEEDLE_PULL;

    return { heard, cents: Math.round(this.cents * 10) / 10 };
  }
}
