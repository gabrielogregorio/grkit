import { near } from '@test/near';
import { turnBetween } from '@/shared/math/angles';
import { headingOf } from './heading';
import { HeadingSmoother } from './heading-smoother';

const radians = (degrees: number) => (degrees * Math.PI) / 180;

describe.each([0, 45, 90, 180, 271, 359])('pointing to %i', (heading) => {
  // Euler angles describe a phone past upright with the opposite direction and a half turn on its own axis.
  test.each([0, 30, 60, 89])('is right tilted %i degrees', (pitch) => {
    const result = headingOf({ alpha: radians(-heading), beta: radians(pitch), gamma: 0 });
    near(turnBetween(heading, result.heading), 0, 0.001);
    near(result.tilt, pitch, 0.001);
  });

  test('is right leaning back past upright', () => {
    const result = headingOf({ alpha: radians(180 - heading), beta: radians(70), gamma: Math.PI });
    near(turnBetween(heading, result.heading), 0, 0.001);
    near(result.tilt, 110, 0.001);
  });
});

test('smoothing across north does not go through south', () => {
  const smoother = new HeadingSmoother();
  smoother.add(359, 0);
  near(turnBetween(0, smoother.add(1, 0.05)), 0, 1);
});
