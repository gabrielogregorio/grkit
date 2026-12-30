import type { Pen, Size } from '@/shared/drawing/pen';
import { DEGREES } from '@/shared/math/angles';
import type { Coordinates } from '@/shared/math/types';
import type { Palette } from '@/shared/theme/palette';

const MARGIN = 40;

function rangeOf(values: readonly number[]): { readonly middle: number; readonly size: number } {
  const [low, high] = [Math.min(...values), Math.max(...values)];

  return { middle: (low + high) / 2, size: high - low || 1e-9 };
}

/** The way that was made, north up, from the green dot to the dark one. */
export function drawTrack(pen: Pen, { width, height }: Size, points: readonly Coordinates[], palette: Palette): void {
  const [origin] = points;
  if (!origin || points.length < 2) {
    pen.text(
      'Sem pontos suficientes para desenhar',
      { x: width / 2, y: height / 2 },
      { size: 14, color: palette.mute },
    );

    return;
  }
  // A degree of longitude is shorter away from the equator.
  const shrink = Math.cos(origin.latitude / DEGREES);
  const flat = points.map(({ latitude, longitude }) => ({ x: longitude * shrink, y: -latitude }));
  const across = rangeOf(flat.map(({ x }) => x));
  const down = rangeOf(flat.map(({ y }) => y));
  const scale = Math.min((width - MARGIN) / across.size, (height - MARGIN) / down.size);
  const placed = flat.map(({ x, y }) => ({
    x: width / 2 + (x - across.middle) * scale,
    y: height / 2 + (y - down.middle) * scale,
  }));
  pen.path(placed, palette.accent, 3);
  placed.slice(0, 1).forEach((start) => pen.circle(start, 7, { fill: palette.ok }));
  placed.slice(-1).forEach((end) => pen.circle(end, 7, { fill: palette.ink }));
}
