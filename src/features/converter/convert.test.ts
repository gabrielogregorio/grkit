import { convert } from './convert';
import { GROUP_NAMES, unitsOf } from './units';

const valueOf = (group: string, from: string, typed: string, to: string) =>
  convert(group, from, typed).find(({ unit }) => unit === to)?.value;

test('converts lengths and temperatures', () => {
  expect(valueOf('Comprimento', 'cm', '250', 'm')).toBe('2,5');
  expect(valueOf('Temperatura', '°C', '100', '°F')).toBe('212');
  expect(valueOf('Temperatura', '°C', '-40', '°F')).toBe('-40');
});

test('what is not a number has no conversion, and the origin is left out', () => {
  expect(valueOf('Comprimento', 'cm', '', 'm')).toBe('-');
  expect(valueOf('Comprimento', 'cm', '1', 'cm')).toBeUndefined();
});

test.each(GROUP_NAMES)('every unit of %s comes back to the same value', (group) => {
  unitsOf(group).forEach(({ toBase, fromBase }) => expect(fromBase(toBase(12.5))).toBeCloseTo(12.5, 8));
});
