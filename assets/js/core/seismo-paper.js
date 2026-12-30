// The look of the paper seismograph: cream paper, red grid, ink trace and the needle.
import { format } from './ui.js';
import { circle, line, text } from './draw.js';
import { RATE, intensity } from './seismo.js';

const PAPER = { sheet: '#F0E7CF', grid: '#DDB9A0', strong: '#C98F76', ink: '#1D2440', arm: '#6B2A1A', label: '#5B4636' };
export const AXES = [['X', 'lados'], ['Y', 'ponta e base'], ['Z', 'cima e baixo']];

function sheetOf(context, x, y, width, height, step) {
  context.fillStyle = PAPER.sheet;
  context.fillRect(x, y, width, height);
  for (let at = 0; at * step <= width; at += 1) {
    line(context, x + at * step, y, x + at * step, y + height, at % 5 === 0 ? PAPER.strong : PAPER.grid, at % 5 === 0 ? 1 : 0.5);
  }
}

function trace(context, samples, axis, xOf, middle, scale, limit) {
  context.beginPath();
  samples.forEach(({ value }, index) => {
    const y = middle - Math.max(-limit, Math.min(limit, value[axis] * scale));
    if (index === 0) {
      context.moveTo(xOf(index), y);
    } else {
      context.lineTo(xOf(index), y);
    }
  });
  context.strokeStyle = PAPER.ink;
  context.lineWidth = 1.4;
  context.lineJoin = 'round';
  context.stroke();
}

/** Moving paper with the needle at the right. `span` is the acceleration at the edge of the paper. */
export function drawNeedle(surface, samples, axis, span, seconds) {
  const context = surface.begin();
  const { width, height } = surface;
  const pen = width - 74;
  const middle = height / 2;
  const newest = samples.length ? Math.round(samples[samples.length - 1].time * RATE) : 0;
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
    line(context, 0, (height * part) / 8, width, (height * part) / 8, part === 4 ? PAPER.strong : PAPER.grid, part === 4 ? 1 : 0.5);
  }
  const limit = middle - 10;
  const visible = samples.slice(-Math.ceil(seconds * RATE));
  trace(context, visible, axis, (index) => pen - ((visible.length - 1 - index) / RATE) * second, middle, limit / span, limit);
  const last = visible.length ? visible[visible.length - 1].value[axis] : 0;
  const tip = middle - Math.max(-limit, Math.min(limit, (last * limit) / span));
  line(context, width - 8, middle, pen, tip, PAPER.arm, 4);
  circle(context, width - 8, middle, 11, { fill: PAPER.arm });
  circle(context, pen, tip, 4.5, { fill: PAPER.ink });
  text(context, `± ${format(span, span < 1 ? 2 : 1)} m/s²`, 8, 13, { size: 12, color: PAPER.label, align: 'left' });
  text(context, `${seconds} s`, 8, height - 11, { size: 12, color: PAPER.label, align: 'left' });
  context.restore();
}

/** One line per minute, the newest at the bottom, like the drum of an observatory. rows: [{ label, bins: [[low, high]] }] */
export function drawDrum(surface, rows, rowCount, binsPerRow, span) {
  const context = surface.begin();
  const { width, height } = surface;
  const left = 46;
  sheetOf(context, 0, 0, width, height, 0.5 * width);
  const step = (width - left - 6) / binsPerRow;
  for (let part = 0; part <= 6; part += 1) {
    const x = left + ((width - left - 6) * part) / 6;
    line(context, x, 0, x, height - 18, PAPER.grid, 0.7);
    text(context, `${part * 10}`, x, height - 9, { size: 11, color: PAPER.label });
  }
  const band = (height - 22) / rowCount;
  rows.forEach(({ label, bins }, index) => {
    const middle = band * (index + 0.5);
    text(context, label, 6, middle, { size: 11, color: PAPER.label, align: 'left' });
    context.beginPath();
    bins.forEach((bin, position) => {
      if (bin) {
        // Strong shaking runs over the neighbor lines, as on real paper.
        const [low, high] = bin.map((value) => Math.max(-3, Math.min(3, value / span)) * band * 0.5);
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
export function drawRecord(context, width, height, event, samples) {
  const small = width < 600;
  const size = small ? 12 : 22;
  const top = small ? 26 : 96;
  const bottom = small ? 20 : 44;
  const seconds = samples.length / RATE;
  const tick = [1, 2, 5, 10, 20, 30].find((value) => seconds / value <= (small ? 7 : 14)) || 60;
  context.fillStyle = PAPER.sheet;
  context.fillRect(0, 0, width, height);
  for (let at = 0; at <= seconds; at += tick) {
    const x = (at / seconds) * width;
    line(context, x, top, x, height - bottom, PAPER.grid, 1);
    text(context, `${at} s`, Math.min(width - size * 1.6, Math.max(size, x)), height - bottom / 2, { size, color: PAPER.label });
  }
  const span = Math.max(0.01, ...samples.map(({ value }) => Math.max(...value.map(Math.abs))));
  const band = (height - top - bottom) / 3;
  [2, 0, 1].forEach((axis, row) => {
    const middle = top + band * (row + 0.5);
    line(context, 0, middle, width, middle, PAPER.strong, 0.7);
    trace(context, samples, axis, (index) => (index / Math.max(1, samples.length - 1)) * width, middle, (band * 0.46) / span, band * 0.48);
    text(context, small ? AXES[axis][0] : `${AXES[axis][0]}, ${AXES[axis][1]}`, 8, middle - band * 0.36, { size, color: PAPER.arm, align: 'left', weight: 500 });
  });
  const level = intensity(event.peak);
  const summary = `Pico ${format(event.peak, 3)} m/s², intensidade ${level.roman}`;
  if (small) {
    text(context, summary, 8, 13, { size, color: PAPER.label, align: 'left' });
    return;
  }
  text(context, `GRKit sismógrafo${event.simulated ? ', SIMULAÇÃO' : ''}`, 20, 32, { size: 28, weight: 500, color: PAPER.arm, align: 'left' });
  text(context, `${new Date(event.id).toLocaleString('pt-BR')}   ${summary} (${level.name})   ${format(event.duration, 1)} s   ${format(event.frequency, 1)} Hz`, 20, 70, { size: 22, color: PAPER.label, align: 'left' });
}
