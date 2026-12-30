import type { Point } from '@/shared/math/types';

export interface Gradient {
  readonly from: Point;
  readonly to: Point;
  /** With a radius the gradient is round, from the center `from` outwards. */
  readonly radius?: number;
  readonly colors: readonly string[];
  readonly stops: readonly number[];
}

export interface Paint {
  readonly fill?: string | Gradient;
  readonly stroke?: string;
  readonly width?: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly corner?: number;
}

export interface TextStyle {
  readonly size: number;
  readonly color: string;
  readonly weight?: '400' | '500' | '700';
  /** Which part of the text goes on the point. The middle, if not told. */
  readonly align?: 'left' | 'center' | 'right';
}

/** What the dials need to draw. Drawings depend on this and not on Skia, so tests can read what was drawn. */
export interface Pen {
  /** Runs the drawing with its own origin and rotation, in degrees. */
  readonly at: (place: Partial<Point> & { readonly turn?: number }, draw: () => void) => void;
  readonly clip: (box: Box, draw: () => void) => void;
  readonly line: (from: Point, to: Point, color: string, width: number) => void;
  readonly dashes: (from: Point, to: Point, color: string, width: number) => void;
  /** An open line through the points. */
  readonly path: (points: readonly Point[], color: string, width: number) => void;
  /** Slice of a circle, in degrees clockwise from the right. */
  readonly slice: (center: Point, radius: number, start: number, sweep: number, color: string) => void;
  readonly circle: (center: Point, radius: number, paint: Paint) => void;
  readonly box: (box: Box, paint: Paint) => void;
  readonly polygon: (points: readonly Point[], color: string) => void;
  /** Centered on the height of the point. */
  readonly text: (content: string, place: Point, style: TextStyle) => void;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}
