import { clamp, normalizeDegrees, turnBetween } from './angles';

test('turns take the short way', () => {
  expect(turnBetween(350, 10)).toBe(20);
  expect(turnBetween(10, 350)).toBe(-20);
  expect(turnBetween(0, 180)).toBe(180);
});

test('degrees stay in one lap and values inside their limits', () => {
  expect(normalizeDegrees(-90)).toBe(270);
  expect(normalizeDegrees(725)).toBe(5);
  expect([clamp(-2, -1, 1), clamp(0.5, -1, 1), clamp(2, -1, 1)]).toEqual([-1, 0.5, 1]);
});
