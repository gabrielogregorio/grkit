import type { Pen } from '@/shared/drawing/pen';
import { clamp } from '@/shared/math/angles';
import type { Axis } from '@/shared/math/axes';
import type { Shake } from './shake';

/** Cream paper, red grid and ink, like the instruments of an observatory. */
export const PAPER = {
  sheet: '#F0E7CF',
  grid: '#DDB9A0',
  strong: '#C98F76',
  ink: '#1D2440',
  otherInk: '#7A1F1F',
  arm: '#6B2A1A',
  label: '#5B4636',
};

interface Trace {
  readonly axis: Axis;
  readonly xOf: (index: number) => number;
  readonly middle: number;
  readonly scale: number;
  /** Farthest from the middle, in points. */
  readonly limit: number;
}

export function drawTrace(pen: Pen, samples: readonly Shake[], { axis, xOf, middle, scale, limit }: Trace): void {
  pen.path(
    samples.map(({ value }, index) => ({
      x: xOf(index),
      y: middle - clamp(value[axis] * scale, -limit, limit),
    })),
    PAPER.ink,
    1.4,
  );
}
