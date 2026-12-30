import { at } from '@/shared/math/at';
import { powerSpectrum } from '@/shared/math/power-spectrum';
import { goertzel } from './goertzel';
import { MorseReader, type MessageHandler } from './morse-reader';
import type { Receiver } from './receiver';
import { Slicer, type Edge, type Level, type SlicerLevels } from './slicer';

const [LOWEST_TONE, HIGHEST_TONE] = [300, 3500];
const [TONE_PARTS, KEPT_BLOCKS] = [4, 8];
/** How far above the room the tone must be, in dB, and for how many blocks, to be followed. */
const [TONE_OVER_ROOM, TONE_BLOCKS] = [16, 2];
/** A beep keeps most of the sound in one frequency and holds it. A voice spreads and slides. */
const PURE = 0.5;
// Measured on the S20 FE: beeps vary up to 6 dB, and what is left in the pauses is 10 dB under them.
const TONE_DROP = { leave: 8.5, enter: 7 };
const TONE_LEVELS: SlicerLevels = { smallest: 12, leave: 0.4, enter: 0.6, drop: TONE_DROP };

interface Block {
  readonly samples: Float64Array;
  readonly number: number;
}

/** Reads Morse from beeps of any pitch. Takes numbered blocks of samples, so lost blocks do not shift the time. */
export class ToneReceiver implements Receiver {
  slicer = new Slicer(TONE_LEVELS);
  readonly reader: MorseReader;
  /** Pitch being followed, in Hz. */
  tone: number | null;
  private readonly blocks: Block[] = [];
  private candidate = { bin: -1, count: 0 };
  private room: number | null = null;
  private levels: number[] = [];
  private tail: Block | null = null;
  private start = 0;
  private peak = 0;
  private loudest = 0;

  /** With `only`, listens to that pitch alone: the way out when music plays in the same room. */
  constructor(
    private readonly rate: number,
    onMessage: MessageHandler,
    private readonly only = 0,
  ) {
    this.tone = only || null;
    this.reader = new MorseReader(onMessage);
  }

  get found(): boolean {
    return this.tone !== null;
  }

  /** Returns the new points of the level. */
  block(samples: Float64Array, number: number): Level[] {
    this.blocks.push({ samples, number });
    if (this.blocks.length > KEPT_BLOCKS) {
      this.blocks.shift();
    }
    const width = this.rate / samples.length;
    const bins = powerSpectrum(samples);
    const [first, last] = [Math.ceil(LOWEST_TONE / width), Math.floor(HIGHEST_TONE / width)];
    const band = Array.from(bins.slice(first, last + 1));
    const middle =
      at(
        [...band].sort((a, b) => a - b),
        Math.floor(band.length / 2),
      ) + 1e-14;
    const before = this.room ?? middle;
    const room = before + (middle - before) * (middle < before ? 0.3 : 0.02);
    this.room = room;
    const peak = first + band.indexOf(Math.max(...band));
    const sum = band.reduce((total, power) => total + power, 0);
    const pure = (at(bins, peak - 1) + at(bins, peak) + at(bins, peak + 1)) / sum > PURE;
    const strong = pure && 10 * Math.log10(at(bins, peak) / Math.max(room, middle)) > TONE_OVER_ROOM;
    const seen = Math.abs(peak - this.candidate.bin) <= 1 ? this.candidate.count : 0;
    this.candidate = strong ? { bin: peak, count: seen + 1 } : { bin: -1, count: 0 };
    const other = this.only === 0 && (this.tone === null || Math.abs(peak * width - this.tone) > width * 2);
    // While a message comes in, only a longer beep takes over: it was probably following something else in the room.
    if (other && this.candidate.count >= (this.reader.busy ? TONE_BLOCKS + 1 : TONE_BLOCKS)) {
      this.reader.clear();
      const tone = peak * width;
      this.tone = tone;
      this.slicer = new Slicer(TONE_LEVELS);
      this.levels = [];
      this.loudest = 0;

      // The tone started before it was recognized.
      return this.blocks.flatMap((block) => this.measure(block, tone, room));
    }

    return this.tone === null ? [] : this.measure({ samples, number }, this.tone, room);
  }

  private mark({ on, time }: Edge): void {
    if (on) {
      this.start = time;
      this.peak = 0;
    } else {
      this.loudest = Math.max(this.loudest, this.peak);
    }
    this.reader.edge(on, time);
  }

  /** A beep far louder than all before it is the real sender: the faint marks were breath, taps or music. */
  private weigh(value: number): void {
    if (!this.slicer.on) {
      return;
    }
    this.peak = Math.max(this.peak, value);
    if (this.loudest > 0 && this.peak > this.loudest + TONE_DROP.leave) {
      this.reader.clear();
      this.reader.edge(true, this.start);
      this.loudest = 0;
    }
  }

  private measure({ samples, number }: Block, tone: number, room: number): Level[] {
    const size = samples.length / TONE_PARTS;

    // Each look takes two parts, half of it already seen: twice as selective, so a near note stays out.
    const joined = new Float64Array(samples.length + size);
    if (this.tail?.number === number - 1) {
      joined.set(this.tail.samples);
    }
    joined.set(samples, size);
    this.tail = { number, samples: samples.slice(-size) };

    return Array.from({ length: TONE_PARTS }, (_, part) => {
      this.levels = [...this.levels, goertzel(joined, part * size, size * 2, tone / this.rate)].slice(-2);
      const mean = this.levels.reduce((sum, level) => sum + level, 0) / this.levels.length;
      // Compared with the room, and never under it: silence is zero, not a deep random valley.
      const value = Math.max(0, 10 * Math.log10(mean / ((room * TONE_PARTS) / 2)) - 6);
      const time = ((number * samples.length + (part - 0.5) * size) / this.rate) * 1000;
      const edge = this.slicer.add(value, time);
      if (edge) {
        this.mark(edge);
      }
      this.weigh(value);

      return { value, time };
    });
  }
}
