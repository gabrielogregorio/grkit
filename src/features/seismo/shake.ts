import type { Axis } from '@/shared/math/axes';
import type { Axes } from '@/shared/math/types';
import type { SeismoOptions } from './settings';

/** Movement without gravity at one instant, in m/s². */
export interface Shake {
  readonly time: number;
  readonly value: Axes;
}

/** Samples per second, after the readings are evenly spaced. */
export const RATE = 50;

export const AXES: Readonly<Record<SeismoOptions['axis'], { readonly index: Axis; readonly name: string }>> = {
  z: { index: 2, name: 'Z, cima e baixo' },
  x: { index: 0, name: 'X, lados' },
  y: { index: 1, name: 'Y, ponta e base' },
};
