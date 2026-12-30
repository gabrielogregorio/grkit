import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import type { Palette } from '@/shared/theme/palette';
import type { ChartPoint } from './chart-history';

export interface ChartStyle {
  readonly colors: readonly (keyof Palette)[];
  readonly seconds: number;
  /** The scale never covers less than this, so noise does not look like a storm. */
  readonly minimumSpan?: number;
  readonly digits?: number;
  /** The scale never goes under this. */
  readonly floor?: number;
  /** Dashed line at this value. */
  readonly mark?: number | undefined;
}

const MARGIN = 10;

function scaleOf(points: readonly ChartPoint[], minimumSpan: number, floor: number): { low: number; high: number } {
  let low = Infinity;
  let high = -Infinity;
  for (const { values } of points) {
    for (const value of values) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  const spare = Math.max(0, minimumSpan - (high - low)) / 2 + (high - low) * 0.08;

  return { low: Math.max(floor, low - spare), high: high + spare + Math.max(0, floor - (low - spare)) };
}

/** Scrolling chart, one line per series, sharing one scale. */
export function drawChart(
  pen: Pen,
  { width, height }: Size,
  points: readonly ChartPoint[],
  { colors, seconds, minimumSpan = 1, digits = 1, floor = -Infinity, mark }: ChartStyle,
  palette: Palette,
): void {
  const end = points.at(-1)?.time;
  if (end === undefined || points.length < 2) {
    pen.text('Aguardando leitura', { x: width / 2, y: height / 2 }, { size: 14, color: palette.mute });

    return;
  }
  const { low, high } = scaleOf(points, minimumSpan, floor);
  const down = (value: number): number => height - MARGIN - ((value - low) / (high - low)) * (height - 2 * MARGIN);
  if (low < 0 && high > 0) {
    pen.line({ x: 0, y: down(0) }, { x: width, y: down(0) }, palette.line, 1);
  }
  if (mark !== undefined && mark < high) {
    pen.dashes({ x: 0, y: down(mark) }, { x: width, y: down(mark) }, palette.ink, 1.5);
  }
  colors.forEach((color, series) =>
    pen.path(
      points.map(({ time, values }) => ({
        x: width - ((end - time) / seconds) * width,
        y: down(values[series] ?? 0),
      })),
      palette[color],
      1.8,
    ),
  );
  const label = { size: 12, color: palette.mute, align: 'left' } as const;
  pen.text(formatNumber(high, digits), { x: 8, y: 12 }, label);
  pen.text(formatNumber(low, digits), { x: 8, y: height - 10 }, label);
}
