import type { Size } from '@/shared/drawing/pen';
import type { Point } from '@/shared/math/types';
import { panned, zoomed, type Camera } from './camera';

/** Where the camera and the fingers were when the fingers on the glass last changed in number. */
export interface Grip {
  readonly camera: Camera;
  readonly fingers: readonly Point[];
}

const TAP_SLOP = 9;
const CLOSEST_FINGERS = 10;

function middleOf(fingers: readonly Point[]): Point {
  return {
    x: fingers.reduce((sum, { x }) => sum + x, 0) / fingers.length,
    y: fingers.reduce((sum, { y }) => sum + y, 0) / fingers.length,
  };
}

function spreadOf([a, b]: readonly Point[]): number {
  return a && b ? Math.max(CLOSEST_FINGERS, Math.hypot(a.x - b.x, a.y - b.y)) : CLOSEST_FINGERS;
}

/** The camera after the fingers moved, always counted from the grip, so no movement is lost or counted twice. */
export function dragged({ camera, fingers: start }: Grip, fingers: readonly Point[], size: Size): Camera {
  const [from, to] = [middleOf(start), middleOf(fingers)];
  const moved = panned(camera, to.x - from.x, to.y - from.y);

  return fingers.length < 2 ? moved : zoomed(moved, Math.log2(spreadOf(fingers) / spreadOf(start)), to, size);
}

export function isTap({ fingers: [start] }: Grip, end: Point): boolean {
  return start !== undefined && Math.hypot(end.x - start.x, end.y - start.y) <= TAP_SLOP;
}
