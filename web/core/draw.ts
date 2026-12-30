// Canvas helpers shared by the dials and charts.
import { last } from './list.ts';
import { format, h } from './ui.ts';
import type { Point, Vector } from './types.ts';
import { at } from './vectors.ts';

export type ColorName = 'bg' | 'panel' | 'well' | 'ink' | 'mute' | 'line' | 'accent' | 'ok' | 'warn' | 'x' | 'y' | 'z';
export type Palette = Readonly<Record<ColorName, string>>;

let palette: Palette | null = null;

function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: ColorName): string => style.getPropertyValue(`--${name}`).trim();

  return {
    bg: read('bg'),
    panel: read('panel'),
    well: read('well'),
    ink: read('ink'),
    mute: read('mute'),
    line: read('line'),
    accent: read('accent'),
    ok: read('ok'),
    warn: read('warn'),
    x: read('x'),
    y: read('y'),
    z: read('z'),
  };
}

export function colors(): Palette {
  palette ??= readPalette();

  return palette;
}

export function forgetColors(): void {
  palette = null;
}

export function context2d(
  canvas: HTMLCanvasElement,
  options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', options);
  if (!context) {
    throw new Error('canvas sem contexto 2d');
  }

  return context;
}

/** Starts a path with a rounded rectangle. `context.roundRect` needs WebView 99. */
export function roundedPath(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  corner: number,
): void {
  const radius = Math.min(corner, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export class Surface {
  readonly canvas: HTMLCanvasElement;
  readonly context: CanvasRenderingContext2D;
  width = 0;
  height = 0;

  constructor(className: string) {
    this.canvas = h('canvas', { class: className });
    this.context = context2d(this.canvas);
  }

  /** Clears and returns the context in CSS pixels, resizing the backing store only when the box changed. */
  begin(): CanvasRenderingContext2D {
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

interface TextStyle {
  size?: number;
  weight?: number;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
}

export function text(
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  { size = 14, weight = 400, color = colors().ink, align = 'center', baseline = 'middle' }: TextStyle = {},
): void {
  context.font = `${weight} ${size}px Roboto, system-ui, sans-serif`;
  context.fillStyle = color;
  context.textAlign = align;
  context.textBaseline = baseline;
  context.fillText(value, x, y);
}

export function line(
  context: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 1,
): void {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

type Paint = string | CanvasGradient;

export function circle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  { fill, stroke, width = 1 }: { fill?: Paint; stroke?: Paint; width?: number } = {},
): void {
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

/** Starts a path through the points. The caller strokes it. */
export function polyline(context: CanvasRenderingContext2D, points: readonly Point[]): void {
  context.beginPath();
  points.forEach(({ x, y }) => context.lineTo(x, y));
}

/** Scrolling chart of the last seconds, one line per series, sharing one scale. */
export class Chart {
  readonly surface: Surface;
  readonly canvas: HTMLCanvasElement;
  readonly seriesColors: readonly ColorName[];
  private readonly seconds: number;
  private readonly minimumSpan: number;
  private readonly digits: number;
  private readonly floor: number;
  private points: { time: number; values: Vector }[] = [];
  /** Dashed line at this value. */
  mark?: number;

  constructor(
    seriesColors: readonly ColorName[],
    { seconds = 10, minimumSpan = 1, digits = 1, floor = -Infinity } = {},
  ) {
    this.surface = new Surface('chart');
    this.canvas = this.surface.canvas;
    this.seriesColors = seriesColors;
    this.seconds = seconds;
    this.minimumSpan = minimumSpan;
    this.digits = digits;
    this.floor = floor;
  }

  clear(): void {
    this.points = [];
  }

  add(time: number, values: Vector): void {
    if (time < (last(this.points)?.time ?? time)) {
      this.points = [];
    }
    this.points.push({ time, values });
    if ((this.points[0]?.time ?? time) < time - this.seconds * 1.5) {
      this.points = this.points.filter((point) => point.time >= time - this.seconds);
    }
  }

  draw(): void {
    const context = this.surface.begin();
    const { width, height } = this.surface;
    const palette = colors();
    const end = last(this.points)?.time;
    if (end === undefined || this.points.length < 2) {
      text(context, 'Aguardando leitura', width / 2, height / 2, { color: palette.mute });

      return;
    }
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
    const vertical = (value: number): number => height - 10 - ((value - low) / (high - low)) * (height - 20);
    if (low < 0 && high > 0) {
      line(context, 0, vertical(0), width, vertical(0), palette.line);
    }
    if (this.mark !== undefined && this.mark < high) {
      context.setLineDash([6, 5]);
      line(context, 0, vertical(this.mark), width, vertical(this.mark), palette.ink, 1.5);
      context.setLineDash([]);
    }
    this.seriesColors.forEach((color, series) => {
      polyline(
        context,
        visible.map((point) => ({
          x: width - ((end - point.time) / this.seconds) * width,
          y: vertical(at(point.values, series)),
        })),
      );
      context.strokeStyle = palette[color];
      context.lineWidth = 1.8;
      context.stroke();
    });
    text(context, format(high, this.digits), 8, 12, { size: 12, color: palette.mute, align: 'left' });
    text(context, format(low, this.digits), 8, height - 10, { size: 12, color: palette.mute, align: 'left' });
  }
}

/** Static line of a finished recording. */
export function plot(surface: Surface, values: Vector, color: ColorName, label: string): void {
  const context = surface.begin();
  const { width, height } = surface;
  const high = Math.max(...values, 0.001);
  const low = Math.min(...values, 0);
  polyline(
    context,
    values.map((value, position) => ({
      x: (position / Math.max(1, values.length - 1)) * width,
      y: height - 10 - ((value - low) / (high - low)) * (height - 34),
    })),
  );
  context.strokeStyle = colors()[color];
  context.lineWidth = 2;
  context.stroke();
  text(context, label, 10, 14, { size: 13, color: colors().mute, align: 'left' });
}
