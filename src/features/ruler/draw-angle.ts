import type { Pen } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { DEGREES, turnBetween } from '@/shared/math/angles';
import type { Point } from '@/shared/math/types';
import type { Palette } from '@/shared/theme/palette';
import type { Handles } from './handles';

const directionOf = (from: Point, to: Point): number => Math.atan2(to.y - from.y, to.x - from.x) * DEGREES;

export function drawAngle(pen: Pen, [vertex, first, second]: Handles, palette: Palette): void {
  const start = directionOf(vertex, first);
  const turn = turnBetween(start, directionOf(vertex, second));
  const degrees = Math.abs(turn);
  pen.slice(vertex, 70, start, turn, palette.panel);
  [first, second].forEach((end) => pen.line(vertex, end, palette.accent, 2));
  [first, second].forEach((end) => pen.circle(end, 13, { fill: palette.accent }));
  pen.circle(vertex, 13, { fill: palette.ink });
  pen.text(
    `${formatNumber(degrees, 1)}°`,
    { x: vertex.x, y: vertex.y + 46 },
    { size: 34, weight: '500', color: palette.ink },
  );
  pen.text(
    `suplemento ${formatNumber(180 - degrees, 1)}°`,
    { x: vertex.x, y: vertex.y + 76 },
    { size: 14, color: palette.mute },
  );
}
