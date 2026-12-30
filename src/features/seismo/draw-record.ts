import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import { intensity } from './intensity';
import { PAPER, drawTrace } from './paper';
import type { Quake } from './settings';
import { AXES, RATE, type Shake } from './shake';

const TICKS = [1, 2, 5, 10, 20, 30];
const LONGEST_TICK = 60;
const SMALL = { size: 12, top: 26, bottom: 20, ticks: 7 };
const LARGE = { size: 22, top: 96, bottom: 44, ticks: 14 };

/** The full record of one event with the three axes. Used on the screen and in the saved picture. */
export function drawRecord(
  pen: Pen,
  { width, height }: Size,
  { id, peak, duration, frequency, simulated }: Quake,
  samples: readonly Shake[],
): void {
  const small = width < 600;
  const { size, top, bottom, ticks } = small ? SMALL : LARGE;
  const seconds = Math.max(1, samples.length / RATE);
  const tick = TICKS.find((value) => seconds / value <= ticks) ?? LONGEST_TICK;
  const label = { size, color: PAPER.label, align: 'left' } as const;
  pen.box({ x: 0, y: 0, width, height }, { fill: PAPER.sheet });
  for (let at = 0; at <= seconds; at += tick) {
    const x = (at / seconds) * width;
    pen.line({ x, y: top }, { x, y: height - bottom }, PAPER.grid, 1);
    pen.text(
      `${at} s`,
      { x: clamp(x, size, width - size * 1.6), y: height - bottom / 2 },
      { ...label, align: 'center' },
    );
  }
  const span = Math.max(0.01, ...samples.map(({ value }) => Math.max(...value.map(Math.abs))));
  const band = (height - top - bottom) / 3;
  Object.values(AXES).forEach(({ index: axis, name }, row) => {
    const middle = top + band * (row + 0.5);
    pen.line({ x: 0, y: middle }, { x: width, y: middle }, PAPER.strong, 0.7);
    drawTrace(pen, samples, {
      axis,
      xOf: (index) => (index / Math.max(1, samples.length - 1)) * width,
      middle,
      scale: (band * 0.46) / span,
      limit: band * 0.48,
    });
    pen.text(
      small ? name.slice(0, 1) : name,
      { x: 8, y: middle - band * 0.36 },
      { ...label, color: PAPER.arm, weight: '500' },
    );
  });
  const level = intensity(peak);
  const summary = `Pico ${formatNumber(peak, 3)} m/s², intensidade ${level.roman}`;
  if (small) {
    pen.text(summary, { x: 8, y: 13 }, label);

    return;
  }
  pen.text(
    `GRKit sismógrafo${simulated ? ', SIMULAÇÃO' : ''}`,
    { x: 20, y: 32 },
    { size: 28, weight: '500', color: PAPER.arm, align: 'left' },
  );
  const facts = [
    new Date(id).toLocaleString('pt-BR'),
    `${summary} (${level.name})`,
    `${formatNumber(duration, 1)} s`,
    `${formatNumber(frequency, 1)} Hz`,
  ];
  pen.text(facts.join('   '), { x: 20, y: 70 }, label);
}
