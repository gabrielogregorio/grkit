import type { Axes, Axis, Vector } from './types.ts';

export const AXIS_ORDER: readonly Axis[] = [0, 1, 2];

/** The first three values of a sensor reading, zero for what the sensor does not have. */
export function axesOf(values: Vector): Axes {
  const [x = 0, y = 0, z = 0] = values;

  return [x, y, z];
}

export function mapAxes(axes: Axes, change: (value: number, axis: Axis) => number): Axes {
  return [change(axes[0], 0), change(axes[1], 1), change(axes[2], 2)];
}

/** Item at a position known to be inside the list. Zero outside it. */
export function at(values: ArrayLike<number>, index: number): number {
  return values[index] ?? 0;
}
