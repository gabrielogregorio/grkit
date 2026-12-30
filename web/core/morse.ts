// Morse code: text to timings, and timings of unknown speed back to text.
import { last } from './list.ts';
import { powerSpectrum } from './math.ts';
import type { Axes } from './types.ts';
import { AXIS_ORDER, at } from './vectors.ts';

const CODES: Readonly<Record<string, string>> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  0: '-----',
  1: '.----',
  2: '..---',
  3: '...--',
  4: '....-',
  5: '.....',
  6: '-....',
  7: '--...',
  8: '---..',
  9: '----.',
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  "'": '.----.',
  '!': '-.-.--',
  '/': '-..-.',
  '(': '-.--.',
  ')': '-.--.-',
  '&': '.-...',
  ':': '---...',
  ';': '-.-.-.',
  '=': '-...-',
  '+': '.-.-.',
  '-': '-....-',
  _: '..--.-',
  '"': '.-..-.',
  $: '...-..-',
  '@': '.--.-.',
};
const LETTERS = new Map(Object.entries(CODES).map(([letter, code]) => [code, letter]));
export interface Sign {
  readonly letter: string;
  readonly code: string;
}
export type Word = readonly Sign[];
export interface Step {
  readonly on: boolean;
  readonly units: number;
  readonly letter: number;
}
export interface Message {
  readonly text: string;
  readonly unit: number;
}
export interface Level {
  readonly value: number;
  readonly time: number;
}
type MessageHandler = (message: Message) => void;
interface Edge {
  readonly on: boolean;
  readonly time: number;
}
interface Span {
  readonly on: boolean;
  ms: number;
}

const UNKNOWN = '□';
const [SHORTEST_UNIT, LONGEST_UNIT] = [30, 1500];
const WINDOW_ITEMS = 60;
const GLITCH_MS = 25;
const LONGEST_MARK_MS = 5000;

/** Accents fall to the base letter; what has no code is listed in `skipped`. */
export function encode(text: string): { readonly words: readonly Word[]; readonly skipped: readonly string[] } {
  const skipped = new Set<string>();
  const toSign = (letter: string): Sign[] => {
    const code = CODES[letter];
    if (code === undefined) {
      skipped.add(letter);

      return [];
    }

    return [{ letter, code }];
  };
  const plain = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const words = plain
    .split(/\s+/)
    .map((word) => Array.from(word).flatMap(toSign))
    .filter((word) => word.length > 0);

  return { words, skipped: [...skipped] };
}

const [SIGN_GAP, LETTER_GAP, WORD_GAP] = [1, 3, 7];

/** With the standard 1-3-7 spacing. `letter` counts letters from zero, for the highlight. */
export function toSteps(words: readonly Word[]): Step[] {
  const letters = words.flatMap((word) =>
    word.map(({ code }, position) => ({ code, gap: position < word.length - 1 ? LETTER_GAP : WORD_GAP })),
  );

  return letters.flatMap(({ code, gap }, letter) =>
    Array.from(code).flatMap((sign, index) => [
      { on: true, units: sign === '-' ? 3 : 1, letter },
      { on: false, units: index < code.length - 1 ? SIGN_GAP : gap, letter },
    ]),
  );
}

/** Joins what a flicker split, and starts at a mark. */
function clean(items: readonly Span[]): Span[] {
  const result: Span[] = [];
  for (const { on, ms } of items) {
    const previous = last(result);
    if (previous && (previous.on === on || ms < GLITCH_MS)) {
      previous.ms += ms;
    } else if (previous || on) {
      result.push({ on, ms });
    }
  }

  return result;
}

/**
 * Length of a dot when the speed is unknown: the one that best explains every mark as 1 or 3 and every pause as 1, 3 or 7.
 * Small costs for the longer classes settle what would fit twice, like three dots read as three dashes.
 */
function estimateUnit(items: readonly Span[], hint: number): number {
  let best = { unit: 0, cost: Infinity };
  const recent = items.slice(-WINDOW_ITEMS);
  for (let unit = SHORTEST_UNIT; unit <= LONGEST_UNIT; unit *= 1.035) {
    const off = (ms: number, units: number): number => Math.log(ms / (unit * units)) ** 2;
    let cost = hint ? 0.25 * Math.min(1, Math.log(unit / hint) ** 2) : 0;
    for (const { on, ms } of recent) {
      cost += on
        ? Math.min(off(ms, 1), off(ms, 3) + 0.005)
        : Math.min(off(ms, 1), off(ms, 3) + 0.02, (ms > unit * 7 ? 0 : off(ms, 7)) + 0.04);
    }
    if (cost < best.cost) {
      best = { unit, cost };
    }
  }

  return best.unit;
}

function translate(items: readonly Span[], unit: number): { readonly text: string; readonly code: string } {
  let text = '';
  let code = '';
  const flush = (): void => {
    text += code ? (LETTERS.get(code) ?? UNKNOWN) : '';
    code = '';
  };
  for (const { on, ms } of items) {
    if (on) {
      code += ms > unit * 2 ? '-' : '.';
    } else if (ms > unit * 2) {
      flush();
      text += ms > unit * 5 ? ' ' : '';
    }
  }

  return { text, code };
}

/** Follows a light turning on and off and keeps the best translation so far, correcting itself as it learns the speed. */
export class MorseReader {
  private readonly onmessage: MessageHandler;
  private items: Span[] = [];
  private done = '';
  private unit = 0;
  /** Speed of the previous message. Zero before the first one. */
  private hint = 0;
  private on = false;
  private since: number | null = null;

  constructor(onmessage: MessageHandler) {
    this.onmessage = onmessage;
  }

  clear(): void {
    this.items = [];
    this.done = '';
    this.unit = 0;
    this.on = false;
    this.since = null;
  }

  get busy(): boolean {
    return this.items.length > 0 || this.on;
  }

  edge(on: boolean, time: number): void {
    if (on === this.on) {
      return;
    }
    if (this.since !== null) {
      this.items.push({ on: this.on, ms: Math.max(1, time - this.since) });
    }
    this.on = on;
    this.since = time;
    if (this.items.length > 0) {
      this.unit = estimateUnit(clean(this.items), this.hint);
    }
    // Long messages: what ends in a word gap is settled, so a change of speed does not rewrite it.
    if (on && this.items.length > WINDOW_ITEMS && (last(this.items)?.ms ?? 0) > this.unit * 5) {
      this.done += translate(clean(this.items), this.unit).text;
      this.hint = this.unit;
      this.items = [];
    }
  }

  /** Text so far, the letter under way and the dot length. Closes the message after a long silence. */
  read(time: number): { readonly text: string; readonly code: string; readonly unit: number } {
    if (this.on && this.since !== null && time - this.since > LONGEST_MARK_MS) {
      // A lamp that stays on is not a message.
      this.on = false;
      this.since = time;
      this.finish();
    }
    const silence = this.on || this.since === null ? 0 : time - this.since;
    if (this.items.length > 0 && silence > Math.max(1500, this.unit * 14)) {
      this.finish();
    }
    const items = clean(this.items);
    const { text, code } = translate(
      silence > 0 && items.length ? [...items, { on: false, ms: silence }] : items,
      this.unit,
    );

    return { text: (this.done + text).trimEnd(), code, unit: this.unit };
  }

  finish(): void {
    const { text } = translate([...clean(this.items), { on: false, ms: this.unit * 3 }], this.unit);
    const message = { text: (this.done + text).trim(), unit: Math.round(this.unit) };
    this.hint = this.unit || this.hint;
    this.items = [];
    this.done = '';
    if (message.text) {
      this.onmessage(message);
    }
  }
}

const SPAN_SECONDS = 6;

interface SlicerLevels {
  /** Least difference between on and off that counts. */
  readonly smallest: number;
  /** Parts of the whole range where a mark ends and starts. */
  readonly leave: number;
  readonly enter: number;
  /** A mark ends when it was last this strong, not when it finally faded: a motor takes a while to stop. */
  readonly strong?: number;
  /** How far under the loudest a mark ends and starts, instead of parts of the range: an echo in the pauses is only a little weaker. */
  readonly drop?: { readonly leave: number; readonly enter: number };
}

const LIGHT_LEVELS: SlicerLevels = { smallest: 20, leave: 0.4, enter: 0.6 };

/** Brightness to on and off. The middle follows the last seconds, so near, far, day and night all work. */
class LightSlicer {
  on = false;
  middle = 0;
  private readonly levels: SlicerLevels;
  private readonly samples: Level[] = [];
  private last: number | null = null;
  private lastStrong = 0;

  constructor(levels: SlicerLevels = LIGHT_LEVELS) {
    this.levels = levels;
  }

  /** The change this sample brought, if any. */
  add(value: number, time: number): Edge | null {
    const before = this.last;
    this.last = time;
    this.samples.push({ value, time });
    while (time - (this.samples[0]?.time ?? time) > SPAN_SECONDS * 1000) {
      this.samples.shift();
    }
    let low = Infinity;
    let high = -Infinity;
    for (const sample of this.samples) {
      low = Math.min(low, sample.value);
      high = Math.max(high, sample.value);
    }
    const { smallest, leave, enter, strong, drop } = this.levels;
    const wide = high - low >= smallest;
    this.middle = (high + low) / 2;
    const level = wide ? (value - low) / (high - low) : 0;
    const next = drop ? wide && value > high - (this.on ? drop.leave : drop.enter) : level > (this.on ? leave : enter);
    if (strong !== undefined && level > strong) {
      this.lastStrong = time;
    }
    if (next === this.on) {
      return null;
    }
    this.on = next;
    if (!next && strong !== undefined) {
      return { on: next, time: this.lastStrong };
    }

    // The change happened somewhere between two frames.
    return { on: next, time: before === null ? time : (before + time) / 2 };
  }
}

const KEPT_MS = 4000;
const LOOK_EVERY = 4;
const SMALLEST_BLINK = 25;

/** Finds in the picture the spot that blinks most and follows it. Each frame is a grid of brightness values. */
class LightFinder {
  spot: number | null = null;
  private readonly columns: number;
  private readonly rows: number;
  private readonly frames: { readonly cells: Uint8Array; readonly time: number }[] = [];
  private count = 0;

  constructor(columns: number, rows: number) {
    this.columns = columns;
    this.rows = rows;
  }

  /** The brightness at the spot, and the earlier samples when the spot has just changed. */
  add(cells: Uint8Array, time: number): { readonly value: number; readonly past: readonly Level[] } {
    this.frames.push({ cells, time });
    while (time - (this.frames[0]?.time ?? time) > KEPT_MS) {
      this.frames.shift();
    }
    this.count += 1;
    const moved = this.count % LOOK_EVERY === 0 && this.look();
    const { spot } = this;
    if (spot === null) {
      return { value: 0, past: [] };
    }
    const past = moved
      ? this.frames.slice(0, -1).map((frame) => ({ value: this.brightest(frame.cells, spot), time: frame.time }))
      : [];

    return { value: this.brightest(cells, spot), past };
  }

  /** Looks for the spot again. Tells whether it moved. */
  private look(): boolean {
    const ranges = this.ranges();
    const best = ranges.reduce((chosen, range, index) => (range > at(ranges, chosen) ? index : chosen), 0);
    const { spot } = this;
    if (
      at(ranges, best) < SMALLEST_BLINK ||
      (spot !== null && (this.isNear(best, spot) || at(ranges, best) <= at(ranges, spot) * 1.5))
    ) {
      return false;
    }
    this.spot = best;

    return true;
  }

  private isNear(one: number, other: number): boolean {
    const across = Math.abs((one % this.columns) - (other % this.columns));
    const down = Math.abs(Math.floor(one / this.columns) - Math.floor(other / this.columns));

    return Math.max(across, down) <= 1;
  }

  private ranges(): Uint8Array {
    const size = this.columns * this.rows;
    const low = new Uint8Array(size).fill(255);
    const high = new Uint8Array(size);
    for (const { cells } of this.frames) {
      for (let i = 0; i < size; i += 1) {
        low[i] = Math.min(at(low, i), at(cells, i));
        high[i] = Math.max(at(high, i), at(cells, i));
      }
    }

    return high.map((value, index) => value - at(low, index));
  }

  /** Brightest of the spot and its neighbors, so a trembling hand does not lose the light. */
  private brightest(cells: Uint8Array, spot: number): number {
    const column = spot % this.columns;
    const row = Math.floor(spot / this.columns);
    let value = 0;
    for (let y = Math.max(0, row - 1); y <= Math.min(this.rows - 1, row + 1); y += 1) {
      for (let x = Math.max(0, column - 1); x <= Math.min(this.columns - 1, column + 1); x += 1) {
        value = Math.max(value, at(cells, y * this.columns + x));
      }
    }

    return value;
  }
}

/** What the screen shows of any receiver. */
export interface Receiver {
  readonly found: boolean;
  readonly slicer: LightSlicer;
  readonly reader: MorseReader;
}

/** The whole receiver: frames in, text out. */
export class MorseReceiver implements Receiver {
  readonly reader: MorseReader;
  slicer = new LightSlicer();
  private readonly finder: LightFinder;

  constructor(columns: number, rows: number, onmessage: MessageHandler) {
    this.finder = new LightFinder(columns, rows);
    this.reader = new MorseReader(onmessage);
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
      this.slicer = new LightSlicer();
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

const [METER_WINDOW, METER_STEP] = [0.04, 0.01];
// A motor at half the sampling rate fades for an instant now and then, so leaving takes a deep drop.
const VIBRATION_LEVELS: SlicerLevels = { smallest: 12, leave: 0.25, enter: 0.5, strong: 0.75 };

/**
 * Strength of a phone motor in dB, from gyroscope readings of about 400 per second.
 * The second difference keeps what is fast, like a motor near 200 Hz, and drops hand movement.
 */
class VibrationMeter {
  private readonly readings: Axes[] = [];
  private readonly power: { readonly seconds: number; readonly value: number }[] = [];
  private next = 0;

  /** A new level every 10 ms, else null. */
  add(vector: Axes, seconds: number): Level | null {
    this.readings.push(vector);
    const [first, second, third] = this.readings;
    if (!first || !second || !third) {
      return null;
    }
    this.readings.shift();
    this.power.push({
      seconds,
      value: AXIS_ORDER.reduce<number>((sum, axis) => sum + (first[axis] - 2 * second[axis] + third[axis]) ** 2, 0),
    });
    while (seconds - (this.power[0]?.seconds ?? seconds) > METER_WINDOW) {
      this.power.shift();
    }
    if (seconds < this.next) {
      return null;
    }
    this.next = seconds + METER_STEP;
    const mean = this.power.reduce((sum, { value }) => sum + value, 0) / this.power.length;

    return { value: Math.max(0, 10 * Math.log10(mean + 1e-12) + 100), time: (seconds - METER_WINDOW / 2) * 1000 };
  }
}

/** Reads Morse from a motor: this phone lying on the same table, or touching the one that sends. */
export class VibrationReceiver implements Receiver {
  found = false;
  readonly slicer = new LightSlicer(VIBRATION_LEVELS);
  readonly reader: MorseReader;
  private readonly meter = new VibrationMeter();

  constructor(onmessage: MessageHandler) {
    this.reader = new MorseReader(onmessage);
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
  slicer = new LightSlicer(TONE_LEVELS);
  readonly reader: MorseReader;
  /** Pitch being followed, in Hz. */
  tone: number | null;
  private readonly rate: number;
  private readonly only: number;
  private readonly blocks: Block[] = [];
  private candidate = { bin: -1, count: 0 };
  private room: number | null = null;
  private levels: number[] = [];
  private tail: Block | null = null;
  private start = 0;
  private peak = 0;
  private loudest = 0;

  /** With `only`, listens to that pitch alone: the way out when music plays in the same room. */
  constructor(sampleRate: number, onmessage: MessageHandler, only = 0) {
    this.rate = sampleRate;
    this.only = only;
    this.tone = only || null;
    this.reader = new MorseReader(onmessage);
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
      this.slicer = new LightSlicer(TONE_LEVELS);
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

/** Power of one frequency, in the same scale as powerSpectrum. */
function goertzel(samples: Float64Array, from: number, size: number, frequency: number): number {
  const factor = 2 * Math.cos(2 * Math.PI * frequency);
  let [before, last, total] = [0, 0, 0];
  for (let i = 0; i < size; i += 1) {
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
    total += window;
    const next = at(samples, from + i) * window + factor * last - before;
    before = last;
    last = next;
  }

  return (2 * (last * last + before * before - factor * last * before)) / (total * total) + 1e-14;
}
