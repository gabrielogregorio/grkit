// Canvas helpers shared by the dials and charts.
import { format, h } from './ui.js';

let palette = null;

export function colors() {
  if (!palette) {
    const style = getComputedStyle(document.documentElement);
    palette = Object.fromEntries(['bg', 'panel', 'well', 'ink', 'mute', 'line', 'accent', 'ok', 'warn', 'x', 'y', 'z'].map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
  }

  return palette;
}

export function forgetColors() {
  palette = null;
}

export class Surface {
  constructor(className) {
    this.canvas = h('canvas', { class: className });
    this.context = this.canvas.getContext('2d');
  }

  /** Clears and returns the context in CSS pixels, resizing the backing store only when the box changed. */
  begin() {
    const ratio = window.devicePixelRatio || 1;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(width * ratio) || this.canvas.height !== Math.round(height * ratio)) {
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
    }
    this.width = width;
    this.height = height;
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.context.clearRect(0, 0, width, height);

    return this.context;
  }
}

export function text(context, value, x, y, { size = 14, weight = 400, color = colors().ink, align = 'center', baseline = 'middle' } = {}) {
  context.font = `${weight} ${size}px Roboto, system-ui, sans-serif`;
  context.fillStyle = color;
  context.textAlign = align;
  context.textBaseline = baseline;
  context.fillText(value, x, y);
}

export function line(context, x1, y1, x2, y2, color, width = 1) {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

export function circle(context, x, y, radius, { fill, stroke, width = 1 } = {}) {
  context.beginPath();
  context.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
  if (fill) {
    context.fillStyle = fill;
    context.fill();
  }
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = width;
    context.stroke();
  }
}

/** Scrolling chart of the last seconds, one line per series, sharing one scale. */
export class Chart {
  constructor(seriesColors, { seconds = 10, minimumSpan = 1, digits = 1, floor = -Infinity } = {}) {
    this.surface = new Surface('chart');
    this.canvas = this.surface.canvas;
    this.seriesColors = seriesColors;
    this.seconds = seconds;
    this.minimumSpan = minimumSpan;
    this.digits = digits;
    this.floor = floor;
    this.points = [];
  }

  add(time, values) {
    if (this.points.length && time < this.points[this.points.length - 1].time) {
      this.points = [];
    }
    this.points.push({ time, values });
    if (this.points[0].time < time - this.seconds * 1.5) {
      this.points = this.points.filter((point) => point.time >= time - this.seconds);
    }
  }

  draw() {
    const context = this.surface.begin();
    const { width, height } = this.surface;
    const palette = colors();
    if (this.points.length < 2) {
      text(context, 'Aguardando leitura', width / 2, height / 2, { color: palette.mute });
      return;
    }
    const end = this.points[this.points.length - 1].time;
    const visible = this.points.filter((point) => point.time >= end - this.seconds);
    let low = Infinity;
    let high = -Infinity;
    for (const point of visible) {
      for (const value of point.values) {
        low = Math.min(low, value);
        high = Math.max(high, value);
      }
    }
    const spare = Math.max(0, this.minimumSpan - (high - low)) / 2 + (high - low) * 0.08;
    high += spare + Math.max(0, this.floor - (low - spare));
    low = Math.max(this.floor, low - spare);
    const vertical = (value) => height - 10 - ((value - low) / (high - low)) * (height - 20);
    if (low < 0 && high > 0) {
      line(context, 0, vertical(0), width, vertical(0), palette.line);
    }
    if (this.mark !== undefined && this.mark < high) {
      context.setLineDash([6, 5]);
      line(context, 0, vertical(this.mark), width, vertical(this.mark), palette.ink, 1.5);
      context.setLineDash([]);
    }
    this.seriesColors.forEach((color, series) => {
      context.beginPath();
      visible.forEach((point, position) => {
        const x = width - ((end - point.time) / this.seconds) * width;
        const y = vertical(point.values[series]);
        if (position === 0) {
          context.moveTo(x, y);
        } else {
          context.lineTo(x, y);
        }
      });
      context.strokeStyle = palette[color];
      context.lineWidth = 1.8;
      context.stroke();
    });
    text(context, format(high, this.digits), 8, 12, { size: 12, color: palette.mute, align: 'left' });
    text(context, format(low, this.digits), 8, height - 10, { size: 12, color: palette.mute, align: 'left' });
  }
}

/** Static line of a finished recording. */
export function plot(surface, values, color, label) {
  const context = surface.begin();
  const { width, height } = surface;
  const high = Math.max(...values, 0.001);
  const low = Math.min(...values, 0);
  context.beginPath();
  values.forEach((value, position) => {
    const x = (position / Math.max(1, values.length - 1)) * width;
    const y = height - 10 - ((value - low) / (high - low)) * (height - 34);
    if (position === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.strokeStyle = colors()[color];
  context.lineWidth = 2;
  context.stroke();
  text(context, label, 10, 14, { size: 13, color: colors().mute, align: 'left' });
}
