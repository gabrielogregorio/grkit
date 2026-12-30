import { parseTyped } from './parse-typed';

test.each([
  ['1.234,5', 1234.5],
  ['1234.5', 1234.5],
  ['-3', -3],
  [' 2,5 ', 2.5],
  ['', NaN],
  ['abc', NaN],
])('reads "%s"', (typed, expected) => {
  expect(parseTyped(typed)).toBe(expected);
});
