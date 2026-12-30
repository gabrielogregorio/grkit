import type { MorseReader } from './morse-reader';
import type { Slicer } from './slicer';

/** What the screen shows of any receiver. */
export interface Receiver {
  readonly found: boolean;
  readonly slicer: Slicer;
  readonly reader: MorseReader;
}
