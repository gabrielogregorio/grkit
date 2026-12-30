import { AXIS_ORDER } from '@/shared/math/axes';
import type { Axes } from '@/shared/math/types';
import type { Level } from './slicer';

const [METER_WINDOW, METER_STEP] = [0.04, 0.01];

/**
 * Strength of a phone motor in dB, from gyroscope readings of about 400 per second.
 * The second difference keeps what is fast, like a motor near 200 Hz, and drops hand movement.
 */
export class VibrationMeter {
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
