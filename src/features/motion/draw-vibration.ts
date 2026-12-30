import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import type { Palette } from '@/shared/theme/palette';
import type { Vibration } from './vibration';

const LABELS = [0.25, 0.5, 0.75];

/** How strong the shaking is at each frequency. */
export function drawVibration(pen: Pen, { width, height }: Size, vibration: Vibration | null, palette: Palette): void {
  if (!vibration) {
    pen.text('Medindo por alguns segundos', { x: width / 2, y: height / 2 }, { size: 14, color: palette.mute });

    return;
  }
  const { bins } = vibration;
  const high = Math.max(...bins, 1e-5);
  const step = width / bins.length;
  bins.forEach((power, index) => {
    const size = Math.sqrt(power / high) * (height - 34);
    pen.box(
      { x: index * step, y: height - 20 - size, width: Math.max(1, step - 0.5), height: size },
      { fill: palette.accent },
    );
  });
  LABELS.forEach((part) =>
    pen.text(
      `${formatNumber(bins.length * vibration.width * part)} Hz`,
      { x: width * part, y: height - 9 },
      { size: 12, color: palette.mute },
    ),
  );
}
