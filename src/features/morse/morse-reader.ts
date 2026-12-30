import { WINDOW_ITEMS, estimateUnit } from './estimate-unit';
import { clean, type Span } from './span';
import { translate } from './translate';

export interface Message {
  readonly text: string;
  readonly unit: number;
}
export type MessageHandler = (message: Message) => void;

const LONGEST_MARK_MS = 5000;

/** Follows a light turning on and off and keeps the best translation so far, correcting itself as it learns the speed. */
export class MorseReader {
  private items: Span[] = [];
  private done = '';
  private unit = 0;
  /** Speed of the previous message. Zero before the first one. */
  private hint = 0;
  private on = false;
  private since: number | null = null;

  constructor(private readonly onMessage: MessageHandler) {}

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
    if (on && this.items.length > WINDOW_ITEMS && (this.items.at(-1)?.ms ?? 0) > this.unit * 5) {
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
      this.onMessage(message);
    }
  }
}
