import type { Pen, Size } from '@/shared/drawing/pen';
import { DEGREES } from '@/shared/math/angles';
import type { Coordinates, Point } from '@/shared/math/types';
import { screenPoint, worldSize, type Camera } from './camera';

export interface Mark extends Coordinates {
  readonly accuracy: number | null;
  readonly kind: 'me' | 'rough' | 'pin';
}

const EARTH = 40075016.686;
// The map is always light, whatever the theme of the app.
const [BLUE, GRAY, ORANGE, WHITE] = ['#2459BD', '#5B6166', '#CC3D08', '#FFFFFF'];
const RING = { stroke: WHITE, width: 3 };

function drawPin(pen: Pen, { x, y }: Point): void {
  const head = { x, y: y - 29 };
  pen.polygon(
    [
      { x, y },
      { x: x - 13, y: y - 22 },
      { x: x + 13, y: y - 22 },
    ],
    ORANGE,
  );
  pen.circle(head, 15, { fill: ORANGE });
  pen.circle(head, 5, { fill: WHITE });
}

export function drawMarks(pen: Pen, size: Size, camera: Camera, marks: readonly Mark[]): void {
  for (const mark of marks) {
    const place = screenPoint(camera, mark, size);
    if (mark.accuracy !== null) {
      const radius = (mark.accuracy / (EARTH * Math.cos(mark.latitude / DEGREES))) * worldSize(camera);
      pen.circle(place, radius, { fill: 'rgba(36, 89, 189, 0.15)', stroke: 'rgba(36, 89, 189, 0.6)' });
    }
    if (mark.kind === 'pin') {
      drawPin(pen, place);
    } else {
      pen.circle(place, 9, { fill: mark.kind === 'me' ? BLUE : GRAY, ...RING });
    }
  }
}
