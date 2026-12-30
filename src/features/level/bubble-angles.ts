import type { Axes, Point } from '@/shared/math/types';
import { edgeAngles } from './edge-angles';
import type { Offsets } from './settings';
import { surfaceAngles } from './surface-angles';

export interface BubbleAngles extends Point {
  readonly standing: boolean;
  readonly quadrant: number;
}

/**
 * Angles for the vials, positive toward the right and toward the top of the vial board.
 * Lying down they are the slopes of the surface; standing, the edge deviation and the lean out of plumb,
 * where the bubble goes down when the phone leans back. The pose only changes past a margin, so it does not flicker.
 */
export function bubbleAngles(gravity: Axes, offsets: Offsets, wasStanding: boolean): BubbleAngles {
  const flatness = Math.abs(gravity[2]) / Math.max(1e-6, Math.hypot(...gravity));
  if (flatness > (wasStanding ? 0.78 : 0.68)) {
    const { x, y } = surfaceAngles(gravity);

    return { standing: false, quadrant: 0, x: x - offsets.x, y: y - offsets.y };
  }
  const { deviation, quadrant, lean } = edgeAngles(gravity);

  return { standing: true, quadrant, x: deviation - offsets.edge, y: -lean };
}
