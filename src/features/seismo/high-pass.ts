import { RATE } from './shake';

const CUTOFF_HERTZ = 0.5;
const K = Math.tan((Math.PI * CUTOFF_HERTZ) / RATE);
const B = 1 / (1 + Math.SQRT2 * K + K * K);
const A1 = 2 * (K * K - 1) * B;
const A2 = (1 - Math.SQRT2 * K + K * K) * B;

/** Second-order Butterworth high-pass: removes gravity and slow tilt. */
export class HighPass {
  private start: number | null = null;
  private z1 = 0;
  private z2 = 0;

  next(raw: number): number {
    this.start ??= raw;
    const x = raw - this.start;
    const y = B * x + this.z1;
    this.z1 = -2 * B * x - A1 * y + this.z2;
    this.z2 = B * x - A2 * y;

    return y;
  }
}
