import type { Pen } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import type { Palette } from '@/shared/theme/palette';
import type { Handles } from './handles';

export function drawArea(pen: Pen, [first, second]: Handles, unit: number, palette: Palette): void {
  const x = Math.min(first.x, second.x);
  const y = Math.min(first.y, second.y);
  const width = Math.abs(first.x - second.x);
  const height = Math.abs(first.y - second.y);
  pen.box({ x, y, width, height }, { fill: palette.panel, stroke: palette.accent, width: 1.5 });
  [first, second].forEach((handle) => pen.circle(handle, 13, { fill: palette.accent }));
  const [across, down] = [width / unit / 10, height / unit / 10];
  const middle = { x: x + width / 2, y: y + height / 2 };
  const small = { size: 14, color: palette.mute };
  pen.text(
    `${formatNumber(across, 2)} x ${formatNumber(down, 2)} cm`,
    { x: middle.x, y: middle.y - 12 },
    { size: 22, weight: '500', color: palette.ink },
  );
  pen.text(`área ${formatNumber(across * down, 1)} cm²`, { x: middle.x, y: middle.y + 14 }, small);
  pen.text(`diagonal ${formatNumber(Math.hypot(across, down), 2)} cm`, { x: middle.x, y: middle.y + 34 }, small);
}
