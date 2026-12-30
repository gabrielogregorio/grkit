import type { Pen, Size } from '@/shared/drawing/pen';
import { clamp } from '@/shared/math/angles';
import type { Point } from '@/shared/math/types';
import { DRUM_BINS, DRUM_ROWS, type DrumRow } from './drum';
import { PAPER } from './paper';

const [LEFT, RIGHT, BOTTOM] = [46, 6, 22];
const PARTS = [0, 1, 2, 3, 4, 5, 6];

/** The stretches of a line without holes. */
function stretches(bins: DrumRow['bins'], place: (index: number, value: number) => Point): Point[][] {
  const found: Point[][] = [[]];
  bins.forEach((bin, index) => {
    if (bin) {
      found.at(-1)?.push(place(index, bin[0]), place(index, bin[1]));
    } else if (found.at(-1)?.length) {
      found.push([]);
    }
  });

  return found.filter((stretch) => stretch.length > 0);
}

/** One line per minute, the newest at the bottom, like the drum of an observatory. */
export function drawDrum(pen: Pen, { width, height }: Size, rows: readonly DrumRow[], span: number): void {
  const inner = width - LEFT - RIGHT;
  const step = inner / DRUM_BINS;
  const band = (height - BOTTOM) / DRUM_ROWS;
  pen.box({ x: 0, y: 0, width, height }, { fill: PAPER.sheet });
  for (const part of PARTS) {
    const x = LEFT + (inner * part) / 6;
    pen.line({ x, y: 0 }, { x, y: height - 18 }, PAPER.grid, 0.7);
    pen.text(`${part * 10}`, { x, y: height - 9 }, { size: 11, color: PAPER.label });
  }
  rows.forEach(({ minute, bins }, row) => {
    const middle = band * (row + 0.5);
    const label = new Date(minute * 60000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    pen.text(label, { x: 6, y: middle }, { size: 11, color: PAPER.label, align: 'left' });
    // Strong shaking runs over the neighbor lines, as on real paper.
    const place = (index: number, value: number): Point => ({
      x: LEFT + index * step,
      y: middle - clamp(value / span, -3, 3) * band * 0.5,
    });
    stretches(bins, place).forEach((points) =>
      pen.path(points, row % 2 === 0 ? PAPER.ink : PAPER.otherInk, Math.max(1, step)),
    );
  });
}
