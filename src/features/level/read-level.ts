import type { Axes } from '@/shared/math/types';
import { bubbleAngles, type BubbleAngles } from './bubble-angles';
import { edgeAngles, type EdgeAngles } from './edge-angles';
import type { Offsets } from './settings';
import { settle } from './settle';

export interface Reading {
  readonly gravity: Axes;
  readonly bubble: BubbleAngles;
  readonly edge: EdgeAngles;
  readonly levelX: boolean;
  readonly levelY: boolean;
}

/** Everything the screen shows for one gravity reading. The previous one keeps limits from flickering. */
export function readLevel(gravity: Axes, offsets: Offsets, previous: Reading | null): Reading {
  const bubble = bubbleAngles(gravity, offsets, previous?.bubble.standing ?? false);
  const edge = edgeAngles(gravity);

  return {
    gravity,
    bubble,
    edge: { ...edge, deviation: edge.deviation - offsets.edge },
    levelX: settle(bubble.x, previous?.levelX ?? false),
    levelY: settle(bubble.y, previous?.levelY ?? false),
  };
}

export function becameLevel(previous: Reading | null, next: Reading): boolean {
  return (next.levelX && !previous?.levelX) || (next.levelY && !previous?.levelY);
}
