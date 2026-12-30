import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import type { Axis } from '@/shared/math/axes';
import { PAPER, drawTrace } from './paper';
import { RATE, type Shake } from './shake';

interface Needle {
  readonly samples: readonly Shake[];
  readonly axis: Axis;
  /** Acceleration at the edge of the paper. */
  readonly span: number;
  /** How much time fits on the paper. */
  readonly seconds: number;
}

const ARM = 74;
const LINES = [1, 2, 3, 4, 5, 6, 7];

/** Moving paper with the needle at the right. */
export function drawNeedle(pen: Pen, { width, height }: Size, { samples, axis, span, seconds }: Needle): void {
  const tipX = width - ARM;
  const middle = height / 2;
  const limit = middle - 10;
  const second = tipX / seconds;
  const now = samples.at(-1)?.time ?? 0;
  pen.box({ x: 0, y: 0, width, height }, { fill: PAPER.sheet });
  for (let at = Math.ceil(now - seconds); at <= now + ARM / second; at += 1) {
    const x = tipX - (now - at) * second;
    const strong = at % 5 === 0;
    pen.line({ x, y: 0 }, { x, y: height }, strong ? PAPER.strong : PAPER.grid, strong ? 1 : 0.5);
  }
  for (const part of LINES) {
    const y = (height * part) / 8;
    pen.line({ x: 0, y }, { x: width, y }, part === 4 ? PAPER.strong : PAPER.grid, part === 4 ? 1 : 0.5);
  }
  drawTrace(pen, samples, {
    axis,
    xOf: (index) => tipX - ((samples.length - 1 - index) / RATE) * second,
    middle,
    scale: limit / span,
    limit,
  });
  const newest = samples.at(-1)?.value[axis] ?? 0;
  const tip = { x: tipX, y: middle - clamp((newest * limit) / span, -limit, limit) };
  const pivot = { x: width - 8, y: middle };
  pen.line(pivot, tip, PAPER.arm, 4);
  pen.circle(pivot, 11, { fill: PAPER.arm });
  pen.circle(tip, 4.5, { fill: PAPER.ink });
  const label = { size: 12, color: PAPER.label, align: 'left' } as const;
  pen.text(`± ${formatNumber(span, span < 1 ? 2 : 1)} m/s²`, { x: 8, y: 13 }, label);
  pen.text(`${seconds} s`, { x: 8, y: height - 11 }, label);
}
