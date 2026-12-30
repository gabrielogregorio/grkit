import { near } from '@test/near';
import { bubbleAngles } from './bubble-angles';
import { bubbleShift } from './bubble-shift';
import { edgeAngles } from './edge-angles';
import { NO_OFFSETS } from './settings';
import { surfaceAngles } from './surface-angles';

const TILT = (5 * Math.PI) / 180;

test('angles match known tilts', () => {
  near(surfaceAngles([Math.sin(TILT), 0, Math.cos(TILT)]).x, 5, 1e-9);
  const upright = edgeAngles([Math.sin(TILT), Math.cos(TILT), 0]);
  near(upright.deviation, 5, 1e-9);
  expect(upright.quadrant).toBe(0);
  expect(edgeAngles([1, 0, 0]).quadrant).toBe(1);
  expect(edgeAngles([-1, 0, 0]).quadrant).toBe(3);
});

test('lying down shows the slopes and standing shows the edge, both without the error of the phone', () => {
  const lying = bubbleAngles([Math.sin(TILT), 0, Math.cos(TILT)], { x: 1, y: 2, edge: 9 }, false);
  expect(lying.standing).toBe(false);
  near(lying.x, 4, 1e-9);
  near(lying.y, -2, 1e-9);
  const standing = bubbleAngles([Math.sin(TILT), Math.cos(TILT), 0], { x: 9, y: 9, edge: 1 }, false);
  expect(standing.standing).toBe(true);
  near(standing.x, 4, 1e-9);
});

test('the pose does not flicker near the limit', () => {
  const between = [0, Math.sqrt(1 - 0.73 ** 2), 0.73] as const;
  expect(bubbleAngles(between, NO_OFFSETS, false).standing).toBe(false);
  expect(bubbleAngles(between, NO_OFFSETS, true).standing).toBe(true);
});

test('the bubble stops at the rim in the same direction', () => {
  expect(bubbleShift(5, 0, 10)).toEqual({ x: 0.5, y: 0 });
  const past = bubbleShift(30, 40, 10);
  near(past.x, 0.6, 1e-9);
  near(past.y, 0.8, 1e-9);
});
