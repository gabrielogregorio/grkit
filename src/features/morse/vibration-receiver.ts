import type { Axes } from '@/shared/math/types';
import { MorseReader, type MessageHandler } from './morse-reader';
import type { Receiver } from './receiver';
import { Slicer, type Level, type SlicerLevels } from './slicer';
import { VibrationMeter } from './vibration-meter';

// A motor at half the sampling rate fades for an instant now and then, so leaving takes a deep drop.
const VIBRATION_LEVELS: SlicerLevels = { smallest: 12, leave: 0.25, enter: 0.5, strong: 0.75 };

/** Reads Morse from a motor: this phone lying on the same table, or touching the one that sends. */
export class VibrationReceiver implements Receiver {
  found = false;
  readonly slicer = new Slicer(VIBRATION_LEVELS);
  readonly reader: MorseReader;
  private readonly meter = new VibrationMeter();

  constructor(onMessage: MessageHandler) {
    this.reader = new MorseReader(onMessage);
  }

  /** Returns the strength when there is a new one. */
  reading(vector: Axes, seconds: number): Level | null {
    const sample = this.meter.add(vector, seconds);
    if (!sample) {
      return null;
    }
    const edge = this.slicer.add(sample.value, sample.time);
    if (edge) {
      this.found = true;
      this.reader.edge(edge.on, edge.time);
    }

    return sample;
  }
}
