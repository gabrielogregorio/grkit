import type { Pen, Size } from '@/shared/drawing/pen';
import type { Point } from '@/shared/math/types';
import type { Palette } from '@/shared/theme/palette';
import { bubbleShift } from './bubble-shift';
import type { Reading } from './read-level';
import { frontText, sidesText } from './side-texts';
import { GAP, VIAL, vialsLayout } from './vials-layout';

const BUBBLE = 24;
const INSET = 9;
const LIQUID = { edge: '#8FA516', middle: '#D3E24A', mark: '#1E2408', bubble: '#F6FAD2' };

const rim = (level: boolean, palette: Palette) => ({
  stroke: level ? palette.ok : palette.line,
  width: level ? 5 : 2,
});

function drawTube(pen: Pen, length: number, shift: number, level: boolean, palette: Palette): void {
  const tube = VIAL - INSET * 2;
  pen.box({ x: 0, y: 0, width: length, height: VIAL, corner: 14 }, { fill: palette.panel });
  pen.box(
    { x: INSET, y: INSET, width: length - INSET * 2, height: tube, corner: tube / 2 },
    {
      fill: {
        from: { x: 0, y: INSET },
        to: { x: 0, y: INSET + tube },
        colors: [LIQUID.edge, LIQUID.middle, LIQUID.edge],
        stops: [0, 0.4, 1],
      },
      ...rim(level, palette),
    },
  );
  const half = BUBBLE + 6;
  const center = length / 2;
  const bubble = center + shift * (length / 2 - INSET - half - 4);
  pen.box(
    { x: bubble - half, y: VIAL / 2 - 15, width: half * 2, height: 28, corner: 14 },
    { fill: LIQUID.bubble, stroke: LIQUID.mark, width: 1.5 },
  );
  for (const side of [-1, 1]) {
    const mark = center + side * (half + 4);
    pen.line({ x: mark, y: INSET }, { x: mark, y: INSET + tube }, LIQUID.mark, 3);
  }
}

function drawRound(pen: Pen, center: Point, radius: number, shift: Point, level: boolean, palette: Palette): void {
  const inner = radius - INSET;
  const travel = inner - BUBBLE - 4;
  pen.circle(center, radius, { fill: palette.panel });
  pen.circle(center, inner, {
    fill: { from: center, to: center, radius: inner, colors: [LIQUID.middle, LIQUID.edge], stops: [0.2, 1] },
    ...rim(level, palette),
  });
  pen.line({ x: center.x - inner, y: center.y }, { x: center.x + inner, y: center.y }, LIQUID.mark, 1);
  pen.line({ x: center.x, y: center.y - inner }, { x: center.x, y: center.y + inner }, LIQUID.mark, 1);
  pen.circle(center, BUBBLE + 4 + (travel - 4) / 2, { stroke: LIQUID.mark, width: 1 });
  pen.circle({ x: center.x + shift.x * travel, y: center.y - shift.y * travel }, BUBBLE, {
    fill: LIQUID.bubble,
    stroke: LIQUID.mark,
    width: 1.5,
  });
  pen.circle(center, BUBBLE + 4, { stroke: LIQUID.mark, width: 3 });
}

interface Options {
  readonly range: number;
  readonly show: (degrees: number) => string;
  readonly palette: Palette;
}

/** Horizontal vial on top, vertical on the left, round one on the right; all turn together so "up" stays up. */
export function drawVials(pen: Pen, size: Size, reading: Reading, { range, show, palette }: Options): void {
  const { bubble, levelX, levelY } = reading;
  const sideways = bubble.quadrant % 2 === 1;
  const board = sideways ? { width: size.height, height: size.width } : size;
  pen.at({ x: size.width / 2, y: size.height / 2, turn: bubble.quadrant * 90 }, () =>
    pen.at({ x: -board.width / 2, y: -board.height / 2 }, () => {
      const { center, radius, text } = vialsLayout(board);
      const level = levelX && levelY;
      drawTube(pen, board.width, bubbleShift(bubble.x, 0, range).x, levelX, palette);
      pen.at({ y: board.height, turn: -90 }, () =>
        drawTube(pen, board.height - VIAL - GAP, bubbleShift(bubble.y, 0, range).x, levelY, palette),
      );
      drawRound(pen, center, radius, bubbleShift(bubble.x, bubble.y, range), level, palette);
      const ink = (done: boolean): string => (done ? palette.ok : palette.ink);
      pen.text(show(Math.hypot(bubble.x, bubble.y)), text, { size: 42, weight: '500', color: ink(level) });
      pen.text(sidesText(reading, show), { x: text.x, y: text.y + 42 }, { size: 16, color: ink(levelX) });
      pen.text(frontText(reading, show), { x: text.x, y: text.y + 68 }, { size: 16, color: ink(levelY) });
    }),
  );
}
