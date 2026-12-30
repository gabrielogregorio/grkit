/** The lowest and highest of what was seen. */
export class ValueRange {
  low = Infinity;
  high = -Infinity;
  latest: number | null = null;

  add(value: number): void {
    this.latest = value;
    this.low = Math.min(this.low, value);
    this.high = Math.max(this.high, value);
  }

  view(): { readonly low: number; readonly high: number; readonly latest: number | null } {
    return { low: this.low, high: this.high, latest: this.latest };
  }
}
