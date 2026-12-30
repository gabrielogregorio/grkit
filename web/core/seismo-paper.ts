// The look of the paper seismograph: cream paper, red grid, ink trace and the needle.
import { last } from './list.ts';
import { circle, line, polyline, text, type Surface } from './draw.ts';
import { clamp } from './math.ts';
import { RATE, intensity, type Shake } from './seismo.ts';
import type { Quake } from './settings.ts';
import type { Axis } from './types.ts';
import { format } from './ui.ts';

const PAPER = {
  sheet: '#F0E7CF',
  grid: '#DDB9A0',
  strong: '#C98F76',
  ink: '#1D2440',
  arm: '#6B2A1A',
  label: '#5B4636',
};
export const AXIS_NAMES = [
  { letter: 'X', meaning: 'lados' },
  { letter: 'Y', meaning: 'ponta e base' },
  { letter: 'Z', meaning: 'cima e baixo' },
] as const;

/** One minute on the drum. Each bin has the lowest and the highest reading of its instant. */
export interface DrumRow {
  readonly minute: number;
  readonly label: string;
  readonly bins: (readonly [low: number, high: number] | null)[];
}

/** Up and down first: it is the axis that moves most. */
const RECORD_ORDER: readonly Axis[] = [2, 0, 1];
const TICKS = [1, 2, 5, 10, 20, 30];
const LONGEST_TICK = 60;

interface TraceShape {
  readonly axis: Axis;
  readonly xOf: (index: number) => number;
  readonly middle: number;
  readonly scale: number;
  /** Farthest from the middle, in pixels. */
  readonly limit: number;
}

function trace(
  context: CanvasRenderingContext2D,
  samples: readonly Shake[],
  { axis, xOf, middle, scale, limit }: TraceShape,
): void {
  polyline(
    context,
    samples.map(({ value }, index) => ({ x: xOf(index), y: middle - clamp(value[axis] * scale, -limit, limit) })),
  );
  context.strokeStyle = PAPER.ink;
  context.lineWidth = 1.4;
  context.lineJoin = 'round';
  context.stroke();
}

/** Moving paper with the needle at the right. `span` is the acceleration at the edge of the paper. */
export function drawNeedle(
  surface: Surface,
  samples: readonly Shake[],
  axis: Axis,
  span: number,
  seconds: number,
): void {
  const context = surface.begin();
  const { width, height } = surface;
  const pen = width - 74;
  const middle = height / 2;
  const newest = Math.round((last(samples)?.time ?? 0) * RATE);
  const second = pen / seconds;
  context.save();
  context.beginPath();
  context.rect(0, 0, width, height);
  context.clip();
  context.fillStyle = PAPER.sheet;
  context.fillRect(0, 0, width, height);
  const first = Math.floor(newest / RATE - width / second);
  for (let at = first; at <= newest / RATE + 74 / second + 1; at += 1) {
    const x = pen - (newest / RATE - at) * second;
    line(context, x, 0, x, height, at % 5 === 0 ? PAPER.strong : PAPER.grid, at % 5 === 0 ? 1 : 0.5);
  }
  for (let part = 1; part < 8; part += 1) {
    line(
      context,
      0,
      (height * part) / 8,
      width,
      (height * part) / 8,
      part === 4 ? PAPER.strong : PAPER.grid,
      part === 4 ? 1 : 0.5,
    );
  }
  const limit = middle - 10;
  const visible = samples.slice(-Math.ceil(seconds * RATE));
  trace(context, visible, {
    axis,
    xOf: (index) => pen - ((visible.length - 1 - index) / RATE) * second,
    middle,
    scale: limit / span,
    limit,
  });
  const newestValue = last(visible)?.value[axis] ?? 0;
  const tip = middle - clamp((newestValue * limit) / span, -limit, limit);
  line(context, width - 8, middle, pen, tip, PAPER.arm, 4);
  circle(context, width - 8, middle, 11, { fill: PAPER.arm });
  circle(context, pen, tip, 4.5, { fill: PAPER.ink });
  text(context, `± ${format(span, span < 1 ? 2 : 1)} m/s²`, 8, 13, { size: 12, color: PAPER.label, align: 'left' });
  text(context, `${seconds} s`, 8, height - 11, { size: 12, color: PAPER.label, align: 'left' });
  context.restore();
}

/** One line per minute, the newest at the bottom, like the drum of an observatory. */
export function drawDrum(
  surface: Surface,
  rows: readonly DrumRow[],
  { rowCount, binsPerRow, span }: { readonly rowCount: number; readonly binsPerRow: number; readonly span: number },
): void {
  const context = surface.begin();
  const { width, height } = surface;
  const left = 46;
  context.fillStyle = PAPER.sheet;
  context.fillRect(0, 0, width, height);
  for (const x of [0, width / 2, width]) {
    line(context, x, 0, x, height, x === 0 ? PAPER.strong : PAPER.grid, x === 0 ? 1 : 0.5);
  }
  const step = (width - left - 6) / binsPerRow;
  for (let part = 0; part <= 6; part += 1) {
    const x = left + ((width - left - 6) * part) / 6;
    line(context, x, 0, x, height - 18, PAPER.grid, 0.7);
    text(context, `${part * 10}`, x, height - 9, { size: 11, color: PAPER.label });
  }
  const band = (height - 22) / rowCount;
  const offset = (value: number): number => clamp(value / span, -3, 3) * band * 0.5;
  rows.forEach(({ label, bins }, index) => {
    const middle = band * (index + 0.5);
    text(context, label, 6, middle, { size: 11, color: PAPER.label, align: 'left' });
    context.beginPath();
    bins.forEach((bin, position) => {
      if (bin) {
        // Strong shaking runs over the neighbor lines, as on real paper.
        const [low, high] = [offset(bin[0]), offset(bin[1])];
        context.moveTo(left + position * step, middle - high - 0.5);
        context.lineTo(left + position * step, middle - low + 0.5);
      }
    });
    context.strokeStyle = index % 2 ? '#7A1F1F' : PAPER.ink;
    context.lineWidth = Math.max(1, step);
    context.stroke();
  });
}

/** The full record of one event with the three axes. Used on screen and in the saved picture. */
export function drawRecord(
  context: CanvasRenderingContext2D,
  { width, height }: { readonly width: number; readonly height: number },
  event: Quake,
  samples: readonly Shake[],
): void {
  const small = width < 600;
  const size = small ? 12 : 22;
  const top = small ? 26 : 96;
  const bottom = small ? 20 : 44;
  const seconds = samples.length / RATE;
  const tick = TICKS.find((value) => seconds / value <= (small ? 7 : 14)) ?? LONGEST_TICK;
  context.fillStyle = PAPER.sheet;
  context.fillRect(0, 0, width, height);
  for (let at = 0; at <= seconds; at += tick) {
    const x = (at / seconds) * width;
    line(context, x, top, x, height - bottom, PAPER.grid, 1);
    text(context, `${at} s`, Math.min(width - size * 1.6, Math.max(size, x)), height - bottom / 2, {
      size,
      color: PAPER.label,
    });
  }
  const span = Math.max(0.01, ...samples.map(({ value }) => Math.max(...value.map((part) => Math.abs(part)))));
  const band = (height - top - bottom) / 3;
  RECORD_ORDER.forEach((axis, row) => {
    const middle = top + band * (row + 0.5);
    line(context, 0, middle, width, middle, PAPER.strong, 0.7);
    trace(context, samples, {
      axis,
      xOf: (index) => (index / Math.max(1, samples.length - 1)) * width,
      middle,
      scale: (band * 0.46) / span,
      limit: band * 0.48,
    });
    const { letter, meaning } = AXIS_NAMES[axis];
    text(context, small ? letter : `${letter}, ${meaning}`, 8, middle - band * 0.36, {
      size,
      color: PAPER.arm,
      align: 'left',
      weight: 500,
    });
  });
  const level = intensity(event.peak);
  const summary = `Pico ${format(event.peak, 3)} m/s², intensidade ${level.roman}`;
  if (small) {
    text(context, summary, 8, 13, { size, color: PAPER.label, align: 'left' });

    return;
  }
  text(context, `GRKit sismógrafo${event.simulated ? ', SIMULAÇÃO' : ''}`, 20, 32, {
    size: 28,
    weight: 500,
    color: PAPER.arm,
    align: 'left',
  });
  text(
    context,
    `${new Date(event.id).toLocaleString('pt-BR')}   ${summary} (${level.name})   ${format(event.duration, 1)} s   ${format(event.frequency, 1)} Hz`,
    20,
    70,
    { size: 22, color: PAPER.label, align: 'left' },
  );
}
