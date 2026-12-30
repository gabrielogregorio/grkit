import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { DEGREES, clamp } from '@/shared/math/angles';
import type { Point } from '@/shared/math/types';
import type { Palette } from '@/shared/theme/palette';

export interface DialReading {
  readonly needle: number;
  readonly speed: number | null;
  readonly limit: number;
  readonly unitName: string;
}

const SCALES = [40, 80, 120, 180, 240];
const LARGEST_SCALE = 360;
const [START, SWEEP] = [135, 270];
const MARKS = Array.from({ length: 41 }, (_, mark) => mark);

export function drawSpeed(
  pen: Pen,
  { width }: Size,
  { needle, speed, limit, unitName }: DialReading,
  palette: Palette,
): void {
  const middle = width / 2;
  const center = { x: middle, y: middle };
  const radius = middle - 6;
  const size = Math.min(1, radius / 170);
  const top = SCALES.find((scale) => Math.max(needle, limit) <= scale * 0.95) ?? LARGEST_SCALE;
  const angle = (value: number): number => START + clamp(value / top, 0, 1) * SWEEP;
  const at = (degrees: number, distance: number): Point => ({
    x: middle + Math.cos(degrees / DEGREES) * distance,
    y: middle + Math.sin(degrees / DEGREES) * distance,
  });
  pen.circle(center, radius, { fill: palette.panel, stroke: palette.line });
  if (limit > 0) {
    pen.slice(center, radius - 5, angle(limit), START + SWEEP - angle(limit), palette.accent);
    pen.circle(center, radius - 13, { fill: palette.panel });
  }
  pen.line(at(angle(needle), radius * 0.42), at(angle(needle), radius - 26), palette.accent, 5);
  for (const mark of MARKS) {
    const major = mark % 5 === 0;
    const value = (mark * top) / (MARKS.length - 1);
    const direction = angle(value);
    pen.line(
      at(direction, radius - (major ? 28 : 18) * size),
      at(direction, radius - 8),
      major ? palette.ink : palette.mute,
      major ? 2.4 : 1,
    );
    if (major) {
      pen.text(formatNumber(value), at(direction, radius - 48 * size), {
        size: 17 * size,
        weight: '500',
        color: palette.ink,
      });
    }
  }
  const over = limit > 0 && speed !== null && speed > limit;
  pen.text(speed === null ? '--' : formatNumber(speed), center, {
    size: radius * 0.46,
    weight: '500',
    color: over ? palette.accent : palette.ink,
  });
  pen.text(unitName, { x: middle, y: middle + radius * 0.34 }, { size: 18 * size, color: palette.mute });
}
