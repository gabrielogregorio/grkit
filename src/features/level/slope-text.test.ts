import { slopeText } from './slope-text';

test('the slope shows in the chosen unit, without its sign', () => {
  expect(slopeText(-45, 'degrees')).toBe('45,0°');
  expect(slopeText(-45, 'percent')).toBe('100,0%');
  expect(slopeText(45, 'mm')).toBe('1.000 mm/m');
});
