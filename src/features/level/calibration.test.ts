import { near } from '@test/near';
import { calibrate, readPose } from './calibration';
import { NO_OFFSETS } from './settings';

const ERROR = { x: 0.7, y: -0.4 };
const SLOPE = { x: 1.5, y: 2.2 };
const FIRST = { x: ERROR.x + SLOPE.x, y: ERROR.y + SLOPE.y };
const TURNED = { x: ERROR.x - SLOPE.x, y: ERROR.y - SLOPE.y };

test('the half turn separates the error of the phone from the slope of the table', () => {
  const offsets = calibrate(FIRST, TURNED, true, { ...NO_OFFSETS, edge: 3 });
  near(offsets.x, ERROR.x, 1e-9);
  near(offsets.y, ERROR.y, 1e-9);
  expect(offsets.edge).toBe(3);
});

test('standing only changes the edge', () => {
  const offsets = calibrate(FIRST, TURNED, false, { x: 1, y: 2, edge: 0 });
  near(offsets.edge, ERROR.x, 1e-9);
  expect(offsets).toMatchObject({ x: 1, y: 2 });
});

test('reads the pose being calibrated', () => {
  expect(readPose([0, 0, 1], true)).toEqual({ x: 0, y: 0 });
  near(readPose([1, 1, 0], false).x, -45, 1e-9);
});
