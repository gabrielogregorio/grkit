const EASE = 0.05;

/** Frames per second, eased so the number can be read. */
export class FrameRate {
  value = 0;
  private previous: number | null = null;

  /** In milliseconds. */
  add(time: number): void {
    if (this.previous !== null && time > this.previous) {
      const now = 1000 / (time - this.previous);
      this.value = this.value === 0 ? now : this.value + (now - this.value) * EASE;
    }
    this.previous = time;
  }
}
