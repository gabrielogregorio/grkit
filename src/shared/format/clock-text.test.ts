import { clockText } from './clock-text';

test.each([
  [0, '00:00,00'],
  [65_379, '01:05,37'],
  [7_265_000, '2:01:05,00'],
  [-50, '00:00,00'],
])('%i ms is %s', (milliseconds, text) => {
  expect(clockText(milliseconds, true)).toBe(text);
});

test('hundredths only show when asked', () => {
  expect(clockText(65_999)).toBe('01:05');
});
