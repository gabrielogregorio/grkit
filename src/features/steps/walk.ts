const STRIDE_BY_HEIGHT = 0.414;
const KEPT_STEPS = 9;
const STOPPED_AFTER_MS = 3000;

export function walkedKilometers(steps: number, heightCm: number): number {
  return (steps * heightCm * STRIDE_BY_HEIGHT) / 100000;
}

/** The pace, from the moments of the last steps. */
export class Cadence {
  private moments: number[] = [];
  private lastAt = 0;

  step(seconds: number, now: number): void {
    this.moments = [...this.moments, seconds].slice(-KEPT_STEPS);
    this.lastAt = now;
  }

  clear(): void {
    this.moments = [];
  }

  /** Steps per minute, or null when standing. */
  read(now: number): number | null {
    const [first] = this.moments;
    const last = this.moments.at(-1);
    if (this.moments.length < 3 || first === undefined || last === undefined || now - this.lastAt > STOPPED_AFTER_MS) {
      return null;
    }

    return ((this.moments.length - 1) / (last - first)) * 60;
  }
}
