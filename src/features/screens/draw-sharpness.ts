import type { Pen, Size } from '@/shared/drawing/pen';

const STEP = 20;
const TEXT_SIZES = [8, 10, 12, 16];
const TEXT_GAP = 32;
const BOARD = { margin: 30, height: 140 };

/** A grid of lines exactly one pixel wide, and small text. */
export function drawSharpness(pen: Pen, size: Size, pixelsPerPoint: number): void {
  const { width, height } = size;
  const pixel = 1 / pixelsPerPoint;
  // A line that starts between two pixels is painted as two gray ones.
  const onPixel = (place: number): number => Math.round(place * pixelsPerPoint) * pixel;
  const middle = height / 2;
  pen.box({ x: 0, y: 0, width, height }, { fill: '#FFFFFF' });
  for (let x = 0; x < width; x += STEP) {
    pen.box({ x: onPixel(x), y: 0, width: pixel, height }, { fill: '#000000' });
  }
  for (let y = 0; y < height; y += STEP) {
    pen.box({ x: 0, y: onPixel(y), width, height: pixel }, { fill: '#000000' });
  }
  pen.circle({ x: width / 2, y: middle }, width / 2 - 2, { stroke: '#DD0000', width: 1 });
  pen.box(
    { x: BOARD.margin, y: middle - BOARD.height / 2, width: width - 2 * BOARD.margin, height: BOARD.height },
    { fill: '#FFFFFF' },
  );
  TEXT_SIZES.forEach((letters, index) =>
    pen.text(
      `Texto de ${letters}: o rato roeu a roupa`,
      { x: width / 2, y: middle + (index - (TEXT_SIZES.length - 1) / 2) * TEXT_GAP },
      { size: letters, color: '#000000' },
    ),
  );
}
