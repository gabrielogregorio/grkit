import type { Pen, Size } from '@/shared/drawing/pen';

const COLUMNS = 3;
const ROWS = 5;
const TOP = 110;
const BOTTOM = 90;
const GAP = 10;

/** Squares one step apart from the background: the darkest grays over black, or the lightest over white. */
export function drawShades(pen: Pen, size: Size, side: 'dark' | 'light'): void {
  const dark = side === 'dark';
  pen.box({ x: 0, y: 0, ...size }, { fill: dark ? '#000000' : '#FFFFFF' });
  const width = size.width / COLUMNS;
  const height = (size.height - TOP - BOTTOM) / ROWS;
  for (let index = 0; index < COLUMNS * ROWS; index += 1) {
    const level = dark ? index + 1 : 254 - index;
    const x = (index % COLUMNS) * width;
    const y = TOP + Math.floor(index / COLUMNS) * height;
    pen.box(
      { x: x + GAP, y: y + GAP, width: width - 2 * GAP, height: height - 2 * GAP },
      { fill: `rgb(${level}, ${level}, ${level})` },
    );
    pen.text(String(level), { x: x + width / 2, y: y + height / 2 }, { size: 13, color: dark ? '#555555' : '#AAAAAA' });
  }
}
