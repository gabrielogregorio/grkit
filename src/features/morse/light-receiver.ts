import { LightFinder } from './light-finder';
import { MorseReader, type MessageHandler } from './morse-reader';
import type { Receiver } from './receiver';
import { Slicer } from './slicer';

/** The whole receiver: frames in, text out. */
export class LightReceiver implements Receiver {
  readonly reader: MorseReader;
  slicer = new Slicer();
  private readonly finder: LightFinder;

  constructor(columns: number, rows: number, onMessage: MessageHandler) {
    this.finder = new LightFinder(columns, rows);
    this.reader = new MorseReader(onMessage);
  }

  /** Grid position of the lamp. */
  get spot(): number | null {
    return this.finder.spot;
  }

  get found(): boolean {
    return this.spot !== null;
  }

  /** Returns the brightness of the lamp. */
  frame(cells: Uint8Array, time: number): number {
    const { value, past } = this.finder.add(cells, time);
    if (this.finder.spot === null) {
      return value;
    }
    if (past.length > 0) {
      // The first flashes came before the spot was known: read them now, unless a message is already under way.
      const fresh = !this.reader.busy;
      this.slicer = new Slicer();
      past.forEach((sample) => this.pass(sample.value, sample.time, fresh));
    }
    this.pass(value, time, true);

    return value;
  }

  private pass(value: number, time: number, tell: boolean): void {
    const edge = this.slicer.add(value, time);
    if (edge && tell) {
      this.reader.edge(edge.on, edge.time);
    }
  }
}
