import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import type { Palette } from '@/shared/theme/palette';
import type { Handles } from './handles';
import { MM_PER_INCH } from './screen-density';

type Division = readonly [every: number, length: number];

const CENTIMETER: readonly Division[] = [
  [10, 40],
  [5, 28],
  [1, 17],
];
const INCH: readonly Division[] = [
  [16, 40],
  [8, 28],
  [4, 20],
  [1, 11],
];

/** The longest division a tick falls on decides its length. */
const tickLength = (tick: number, divisions: readonly Division[]): number =>
  divisions.find(([every]) => tick % every === 0)?.[1] ?? 0;

const ticksIn = (length: number, step: number): number[] =>
  Array.from({ length: Math.floor(length / step) + 1 }, (_, tick) => tick);

/** Between the handles when there is room, or else outside them. */
function labelY(top: number, bottom: number, height: number): number {
  if (bottom - top > 130) {
    return clamp((top + bottom) / 2, 50, height - 50);
  }

  return bottom + 60 > height - 30 ? top - 60 : bottom + 50;
}

export function drawLength(
  pen: Pen,
  { width, height }: Size,
  [first, second]: Handles,
  unit: number,
  palette: Palette,
): void {
  const [top, bottom] = [Math.min(first.y, second.y), Math.max(first.y, second.y)];
  const middle = width / 2;
  pen.box({ x: 0, y: top, width, height: bottom - top }, { fill: palette.panel });
  for (const mm of ticksIn(height, unit)) {
    const y = mm * unit;
    pen.line({ x: 0, y }, { x: tickLength(mm, CENTIMETER), y }, palette.ink, mm % 10 === 0 ? 1.8 : 1);
    if (mm % 10 === 0 && mm > 0) {
      pen.text(String(mm / 10), { x: 54, y }, { size: 18, weight: '500', color: palette.ink });
    }
  }
  const sixteenth = (MM_PER_INCH / 16) * unit;
  for (const tick of ticksIn(height, sixteenth)) {
    const y = tick * sixteenth;
    pen.line({ x: width - tickLength(tick, INCH), y }, { x: width, y }, palette.mute, tick % 16 === 0 ? 1.8 : 1);
    if (tick % 16 === 0 && tick > 0) {
      pen.text(`${tick / 16}"`, { x: width - 56, y }, { size: 16, color: palette.mute });
    }
  }
  for (const { y } of [first, second]) {
    pen.line({ x: 0, y }, { x: width, y }, palette.accent, 1.5);
    pen.circle({ x: middle, y }, 15, { fill: palette.accent });
    [-3, 3].forEach((gap) => pen.line({ x: middle - 6, y: y + gap }, { x: middle + 6, y: y + gap }, palette.panel, 2));
  }
  const millimeters = (bottom - top) / unit;
  const place = labelY(top, bottom, height);
  pen.text(
    `${formatNumber(millimeters / 10, 2)} cm`,
    { x: middle, y: place - 8 },
    { size: 34, weight: '500', color: palette.ink },
  );
  pen.text(
    `${formatNumber(millimeters / MM_PER_INCH, 2)} pol`,
    { x: middle, y: place + 22 },
    { size: 16, color: palette.mute },
  );
}
