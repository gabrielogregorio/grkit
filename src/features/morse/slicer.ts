/** How strong the signal was at an instant, in milliseconds. */
export interface Level {
  readonly value: number;
  readonly time: number;
}
export interface Edge {
  readonly on: boolean;
  readonly time: number;
}

const SPAN_SECONDS = 6;

export interface SlicerLevels {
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
export class Slicer {
  on = false;
  middle = 0;
  private readonly samples: Level[] = [];
  private last: number | null = null;
  private lastStrong = 0;

  constructor(private readonly levels: SlicerLevels = LIGHT_LEVELS) {}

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
