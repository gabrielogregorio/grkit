import type { Pen, Size } from '@/shared/drawing/pen';
import { DEGREES } from '@/shared/math/angles';
import type { Satellite } from '@/shared/phone/answers';
import type { Palette } from '@/shared/theme/palette';

const LETTERS = [
  { letter: 'N', x: 0, y: -1 },
  { letter: 'L', x: 1, y: 0 },
  { letter: 'S', x: 0, y: 1 },
  { letter: 'O', x: -1, y: 0 },
];
const ELEVATIONS = [0, 30, 60];

/** The sky seen from below: the horizon on the rim, straight up in the middle. */
export function drawSky(pen: Pen, { width }: Size, satellites: readonly Satellite[], palette: Palette): void {
  const middle = width / 2;
  const center = { x: middle, y: middle };
  const radius = middle - 26;
  pen.circle(center, radius, { fill: palette.panel });
  ELEVATIONS.forEach((elevation) => pen.circle(center, radius * (1 - elevation / 90), { stroke: palette.line }));
  LETTERS.forEach(({ letter, x, y }) =>
    pen.text(
      letter,
      { x: middle + x * (radius + 14), y: middle + y * (radius + 14) },
      { size: 16, weight: '500', color: palette.ink },
    ),
  );
  for (const { id, elevation, azimuth, used } of satellites) {
    const distance = radius * (1 - elevation / 90);
    const direction = (azimuth - 90) / DEGREES;
    const place = { x: middle + Math.cos(direction) * distance, y: middle + Math.sin(direction) * distance };
    pen.circle(place, 13, used ? { fill: palette.ok } : { stroke: palette.mute, width: 1.5 });
    pen.text(String(id), place, { size: 12, weight: '500', color: used ? palette.panel : palette.mute });
  }
}
