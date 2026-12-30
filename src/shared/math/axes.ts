import type { Axes, Vector } from './types';

export type Axis = 0 | 1 | 2;
export const AXIS_ORDER: readonly Axis[] = [0, 1, 2];

/** The first three values of a reading, zero for what the sensor does not have. */
export function axesOf([x = 0, y = 0, z = 0]: Vector): Axes {
  return [x, y, z];
}

export function mapAxes(axes: Axes, change: (value: number, axis: Axis) => number): Axes {
  return [change(axes[0], 0), change(axes[1], 1), change(axes[2], 2)];
}
