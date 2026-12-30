import { formatNumber } from './format-number';

test('numbers use the Brazilian format', () => {
  expect(formatNumber(1234.56, 1)).toBe('1.234,6');
  expect(formatNumber(7)).toBe('7');
});
