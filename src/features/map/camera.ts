import type { Size } from '@/shared/drawing/pen';
import { clamp } from '@/shared/math/angles';
import type { Coordinates, Point } from '@/shared/math/types';
import { fromMercator, toMercator } from './mercator';

export interface Camera {
  /** Middle of the screen, in Mercator from 0 to 1. */
  readonly center: Point;
  readonly zoom: number;
}
export interface Tile {
  readonly key: string;
  readonly url: string;
  readonly left: number;
  readonly top: number;
  readonly size: number;
}

const TILE = 256;
const [MIN_ZOOM, MAX_ZOOM, DEEPEST_TILE] = [2, 19, 19];
const SERVER = 'https://tile.openstreetmap.org';

const wrap = (part: number): number => ((part % 1) + 1) % 1;
/** Side of the whole world on the screen. */
export const worldSize = ({ zoom }: Camera): number => TILE * 2 ** zoom;

export function lookAt(place: Coordinates, zoom: number): Camera {
  return { center: toMercator(place), zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) };
}

export function panned(camera: Camera, dx: number, dy: number): Camera {
  const world = worldSize(camera);
  const { x, y } = camera.center;

  return { ...camera, center: { x: wrap(x - dx / world), y: clamp(y - dy / world, 0, 1) } };
}

/** Zooms keeping the place under the anchor where it is. */
export function zoomed(camera: Camera, steps: number, anchor: Point, { width, height }: Size): Camera {
  const next = { ...camera, zoom: clamp(camera.zoom + steps, MIN_ZOOM, MAX_ZOOM) };
  const growth = worldSize(next) / worldSize(camera) - 1;

  return panned(next, -(anchor.x - width / 2) * growth, -(anchor.y - height / 2) * growth);
}

export function placeAt(camera: Camera, { x, y }: Point, { width, height }: Size): Coordinates {
  const { center } = panned(camera, width / 2 - x, height / 2 - y);

  return fromMercator(center);
}

export function screenPoint(camera: Camera, place: Coordinates, { width, height }: Size): Point {
  const world = worldSize(camera);
  const { x, y } = toMercator(place);

  return {
    // The short way around the world.
    x: (wrap(x - camera.center.x + 0.5) - 0.5) * world + width / 2,
    y: (y - camera.center.y) * world + height / 2,
  };
}

/** The level whose pictures look right: a little finer than the zoom, sharper on dense screens. */
export function tileLevel({ zoom }: Camera): number {
  return clamp(Math.round(zoom + 0.4), 0, DEEPEST_TILE);
}

export function visibleTiles(camera: Camera, { width, height }: Size, level: number): Tile[] {
  const count = 2 ** level;
  const world = worldSize(camera);
  const size = world / count;
  const left = camera.center.x * world - width / 2;
  const top = camera.center.y * world - height / 2;
  const tiles: Tile[] = [];
  const lastRow = Math.min(count - 1, Math.floor((top + height) / size));
  for (let row = Math.max(0, Math.floor(top / size)); row <= lastRow; row += 1) {
    for (let column = Math.floor(left / size); column * size < left + width; column += 1) {
      tiles.push({
        key: `${level}/${column}/${row}`,
        url: `${SERVER}/${level}/${((column % count) + count) % count}/${row}.png`,
        left: column * size - left,
        top: row * size - top,
        size,
      });
    }
  }

  return tiles;
}
