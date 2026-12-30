import { near } from '@test/near';
import { Smoother } from './smoother';

test.each([50, 400])('converges at the same pace at %i readings per second', (rate) => {
  const smoother = new Smoother(0.5);
  smoother.add([0], 0);
  let value = 0;
  for (let i = 1; i <= rate / 2; i += 1) {
    [value = 0] = smoother.add([1], i / rate);
  }
  near(value, 1 - Math.exp(-1), 0.001);
});

test('starts over after a pause or when the clock goes back', () => {
  const smoother = new Smoother(0.5);
  smoother.add([0], 10);
  expect(smoother.add([8], 13)).toEqual([8]);
  expect(smoother.add([3], 1)).toEqual([3]);
});
