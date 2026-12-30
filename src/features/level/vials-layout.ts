import type { Size } from '@/shared/drawing/pen';
import type { Point } from '@/shared/math/types';

export const VIAL = 60;
export const GAP = 14;
const TEXT_ROOM = 128;
const TEXT_WIDTH = 190;
const SMALLEST_RADIUS = 40;

/** Where the round vial and the numbers go, in what the two straight vials leave free. */
export function vialsLayout({ width, height }: Size): {
  readonly center: Point;
  readonly radius: number;
  readonly text: Point;
} {
  const start = VIAL + GAP;
  const freeWidth = width - start;
  const freeHeight = height - start;
  if (freeWidth > freeHeight * 1.3) {
    const radius = Math.max(SMALLEST_RADIUS, Math.min(freeHeight / 2, (freeWidth - TEXT_WIDTH) / 2) - 4);
    const center = { x: start + radius + 4, y: start + freeHeight / 2 };
    const edge = center.x + radius;

    return { center, radius, text: { x: edge + (width - edge) / 2, y: center.y - 36 } };
  }
  const radius = Math.max(SMALLEST_RADIUS, Math.min(freeWidth / 2, (freeHeight - TEXT_ROOM) / 2) - 4);
  const center = { x: start + freeWidth / 2, y: start + (freeHeight - TEXT_ROOM) / 2 };

  return { center, radius, text: { x: center.x, y: center.y + radius + 36 } };
}
