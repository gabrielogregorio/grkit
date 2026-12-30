import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import type { Point } from '@/shared/math/types';
import type { Palette } from '@/shared/theme/palette';

const RINGS = [0.25, 0.5, 0.75];

/** A ball that runs away from the center with the push, up to 1 g at the rim. */
export function drawForce(
  pen: Pen,
  { width }: Size,
  { force, trail }: { readonly force: Point; readonly trail: readonly Point[] },
  palette: Palette,
): void {
  const middle = width / 2;
  const radius = middle - 10;
  const center = { x: middle, y: middle };
  const place = ({ x, y }: Point): Point => ({
    x: middle + clamp(x, -1, 1) * radius,
    y: middle - clamp(y, -1, 1) * radius,
  });
  pen.circle(center, radius, { fill: palette.panel, stroke: palette.line });
  for (const g of RINGS) {
    pen.circle(center, radius * g, { stroke: palette.line });
    pen.text(
      `${formatNumber(g, 2)} g`,
      { x: middle + 4, y: middle - radius * g + 10 },
      { size: 12, color: palette.mute, align: 'left' },
    );
  }
  pen.line({ x: middle - radius, y: middle }, { x: middle + radius, y: middle }, palette.line, 1);
  pen.line({ x: middle, y: middle - radius }, { x: middle, y: middle + radius }, palette.line, 1);
  pen.path(trail.map(place), palette.mute, 1.5);
  pen.circle(place(force), 14, { fill: palette.accent });
}
