import type { Pen, Size } from '@/shared/drawing/pen';
import type { Palette } from '@/shared/theme/palette';

const LETTERS: Readonly<Record<number, string>> = { 0: 'N', 90: 'L', 180: 'S', 270: 'O' };
const CENTER = { x: 0, y: 0 };

interface Dial {
  readonly heading: number;
  readonly target: number | null;
  /** Where the sun is, when it is up and the position is known. */
  readonly sun: number | null;
}

function drawTicks(pen: Pen, radius: number, heading: number, palette: Palette): void {
  for (let degree = 0; degree < 360; degree += 3) {
    const major = degree % 30 === 0;
    pen.at({ turn: degree - heading }, () => {
      const end = { x: 0, y: -radius + (major ? 20 : 11) };
      pen.line({ x: 0, y: -radius + 4 }, end, major ? palette.ink : palette.mute, major ? 2.4 : 1);
      if (!major) {
        return;
      }
      const letter = LETTERS[degree];
      const place = { x: 0, y: -radius + 38 };
      if (letter) {
        pen.text(letter, place, { size: 26, weight: '700', color: degree === 0 ? palette.accent : palette.ink });
      } else {
        pen.text(String(degree), place, { size: 14, color: palette.mute });
      }
    });
  }
}

function drawHalfNeedle(pen: Pen, tip: number, color: string): void {
  pen.polygon(
    [
      { x: 0, y: tip },
      { x: 11, y: 0 },
      { x: -11, y: 0 },
    ],
    color,
  );
}

export function drawDial(pen: Pen, { width, height }: Size, { heading, target, sun }: Dial, palette: Palette): void {
  const radius = Math.min(width, height) / 2 - 14;
  pen.at({ x: width / 2, y: height / 2 }, () => {
    pen.circle(CENTER, radius, { fill: palette.panel, stroke: palette.line });
    drawTicks(pen, radius, heading, palette);
    pen.at({ turn: -heading }, () => {
      drawHalfNeedle(pen, -radius + 60, palette.accent);
      drawHalfNeedle(pen, radius - 60, palette.line);
    });
    pen.circle(CENTER, 6, { fill: palette.ink });
    if (target !== null) {
      pen.at({ turn: target - heading }, () => {
        const tip = { x: 0, y: -radius + 60 };
        pen.line(tip, CENTER, palette.mark, 3);
        pen.circle(tip, 7, { fill: palette.mark });
      });
    }
    if (sun !== null) {
      pen.at({ turn: sun - heading }, () => pen.circle({ x: 0, y: -radius + 72 }, 8, { fill: palette.warn }));
    }
    pen.polygon(
      [
        { x: 0, y: -radius + 10 },
        { x: -9, y: -radius - 12 },
        { x: 9, y: -radius - 12 },
      ],
      palette.ink,
    );
  });
}
