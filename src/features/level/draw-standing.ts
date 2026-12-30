import type { Pen, Size } from '@/shared/drawing/pen';
import { DEGREES, clamp } from '@/shared/math/angles';
import type { Palette } from '@/shared/theme/palette';
import type { Reading } from './read-level';
import { edgeText } from './side-texts';

const LYING_LEAN = 60;

interface Options {
  readonly plumb: boolean;
  readonly show: (degrees: number) => string;
  readonly palette: Palette;
}

function drawPlumb(pen: Pen, { height }: Size, { edge, levelX, levelY }: Reading, { show, palette }: Options): void {
  const level = levelX && levelY;
  const length = height * 0.62;
  const anchor = -height / 2 + 6;
  const swing = clamp((edge.deviation * 3) / DEGREES, -1, 1) * DEGREES;
  pen.line({ x: 0, y: anchor }, { x: 0, y: anchor + length + 26 }, palette.line, 2);
  pen.at({ y: anchor, turn: swing }, () => {
    pen.line({ x: 0, y: 0 }, { x: 0, y: length - 26 }, palette.ink, 2);
    pen.polygon(
      [
        { x: -15, y: length - 26 },
        { x: 15, y: length - 26 },
        { x: 0, y: length + 14 },
      ],
      level ? palette.ok : palette.accent,
    );
  });
  const ink = level ? palette.ok : palette.ink;
  pen.text(show(edge.deviation), { x: 0, y: height / 2 - 74 }, { size: 44, weight: '500', color: ink });
  const lean = `lateral   |   frente e trás ${show(edge.lean)}`;
  pen.text(lean, { x: 0, y: height / 2 - 36 }, { size: 15, color: palette.mute });
}

function drawHorizon(pen: Pen, { width, height }: Size, reading: Reading, { show, palette }: Options): void {
  const { edge, levelX } = reading;
  const reach = width + height;
  pen.at({ turn: edge.deviation }, () => {
    pen.box({ x: -reach, y: 0, width: reach * 2, height: reach }, { fill: palette.well });
    pen.line({ x: -reach, y: 0 }, { x: reach, y: 0 }, levelX ? palette.ok : palette.accent, 3);
  });
  pen.line({ x: -width / 2, y: 0 }, { x: -width / 2 + 40, y: 0 }, palette.ink, 3);
  pen.line({ x: width / 2, y: 0 }, { x: width / 2 - 40, y: 0 }, palette.ink, 3);
  const ink = levelX ? palette.ok : palette.ink;
  pen.text(show(edge.deviation), { x: 0, y: -52 }, { size: 54, weight: '500', color: ink });
  pen.text(edgeText(reading), { x: 0, y: 40 }, { size: 17, color: palette.mute });
}

/** Horizon or plumb line, for the phone standing on an edge. */
export function drawStanding(pen: Pen, size: Size, reading: Reading, options: Options): void {
  const { palette, plumb } = options;
  const middle = { x: size.width / 2, y: size.height / 2 };
  if (Math.abs(reading.edge.lean) > LYING_LEAN) {
    pen.text('Levante o celular', { x: middle.x, y: middle.y - 14 }, { size: 28, weight: '500', color: palette.ink });
    const hint = 'Este modo mede com ele em pé, na borda.';
    pen.text(hint, { x: middle.x, y: middle.y + 22 }, { size: 16, color: palette.mute });

    return;
  }
  const area = { x: 0, y: 0, ...size, corner: 14 };
  const sideways = reading.edge.quadrant % 2 === 1;
  const board = sideways ? { width: size.height, height: size.width } : size;
  pen.clip(area, () => {
    pen.box(area, { fill: palette.panel });
    pen.at({ ...middle, turn: reading.edge.quadrant * 90 }, () =>
      (plumb ? drawPlumb : drawHorizon)(pen, board, reading, options),
    );
  });
}
