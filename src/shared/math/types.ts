export type Vector = readonly number[];
export type Axes = readonly [x: number, y: number, z: number];

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}
