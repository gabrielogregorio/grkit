import { AXIS_ORDER, mapAxes } from '@/shared/math/axes';
import type { Shake } from './shake';

const NOISE_PART = 0.1;
const LONGEST_PAUSE = 1;

/** By zero crossings of the strongest axis, enough to tell a thud from a sway. */
export function dominantFrequency(samples: readonly Shake[]): number {
  const energy = mapAxes([0, 0, 0], (_, axis) => samples.reduce((sum, { value }) => sum + value[axis] ** 2, 0));
  const axis = AXIS_ORDER.reduce((best, candidate) => (energy[candidate] > energy[best] ? candidate : best));
  const floor = Math.max(...samples.map(({ value }) => Math.abs(value[axis]))) * NOISE_PART;
  const strong = samples.filter(({ value }) => Math.abs(value[axis]) > floor);
  let crossings = 0;
  let active = 0;
  strong.forEach(({ time, value }, index) => {
    const previous = strong[index - 1];
    if (previous && time - previous.time < LONGEST_PAUSE) {
      active += time - previous.time;
      crossings += Math.sign(value[axis]) === Math.sign(previous.value[axis]) ? 0 : 1;
    }
  });

  return active > 0 ? crossings / 2 / active : 0;
}
