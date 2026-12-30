import type { Size } from '@/shared/drawing/pen';
import type { Point } from '@/shared/math/types';
import type { RulerMode } from './settings';

export type Handles = readonly [Point, Point, Point];
const GRAB_RADIUS = 60;

/** The ruler and the area use only the first two. */
export function startingHandles(mode: RulerMode, { width, height }: Size, unit: number): Handles {
  const spare = { x: width * 0.85, y: height * 0.35 };
  switch (mode) {
    case 'length':
      return [{ x: width / 2, y: 10 * unit }, { x: width / 2, y: 60 * unit }, spare];
    case 'area':
      return [{ x: width * 0.25, y: height * 0.25 }, { x: width * 0.75, y: height * 0.6 }, spare];
    case 'angle':
      return [{ x: width * 0.5, y: height * 0.7 }, { x: width * 0.2, y: height * 0.3 }, spare];
  }
}

/** Position of the handle the finger took, or null when it is far from all of them. */
export function grabbedHandle(mode: RulerMode, handles: Handles, finger: Point): number | null {
  const used = mode === 'angle' ? handles : handles.slice(0, 2);
  const distances = used.map(({ x, y }) =>
    mode === 'length' ? Math.abs(y - finger.y) : Math.hypot(x - finger.x, y - finger.y),
  );
  const nearest = Math.min(...distances);

  return nearest < GRAB_RADIUS ? distances.indexOf(nearest) : null;
}

export function withHandle([first, second, third]: Handles, position: number, place: Point): Handles {
  return [position === 0 ? place : first, position === 1 ? place : second, position === 2 ? place : third];
}
