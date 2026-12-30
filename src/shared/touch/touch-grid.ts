import type { Size } from '@/shared/drawing/pen';
import type { Point } from '@/shared/math/types';

const CELL = 40;
/** A longer jump of one finger is not a fast swipe: it is a stretch that did not answer. */
const LONGEST_JUMP = CELL * 2.5;

export interface Grid {
  readonly columns: number;
  readonly rows: number;
  readonly width: number;
  readonly height: number;
}

export function gridOf({ width, height }: Size): Grid {
  const columns = Math.max(1, Math.round(width / CELL));
  const rows = Math.max(1, Math.round(height / CELL));

  return { columns, rows, width: width / columns, height: height / rows };
}

function cellAt({ columns, rows, width, height }: Grid, { x, y }: Point): number | null {
  const column = Math.floor(x / width);
  const row = Math.floor(y / height);

  return column < 0 || row < 0 || column >= columns || row >= rows ? null : row * columns + column;
}

/** The cells a finger crossed since its last place, when it is known. */
export function crossedCells(grid: Grid, from: Point | undefined, to: Point): number[] {
  const distance = from ? Math.hypot(to.x - from.x, to.y - from.y) : 0;
  const start = from && distance <= LONGEST_JUMP ? from : to;
  const steps = Math.max(1, Math.ceil(distance / (CELL / 4)));

  return Array.from({ length: steps + 1 }, (_, step) =>
    cellAt(grid, {
      x: start.x + ((to.x - start.x) * step) / steps,
      y: start.y + ((to.y - start.y) * step) / steps,
    }),
  ).filter((cell) => cell !== null);
}
