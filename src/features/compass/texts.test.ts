import { cardinal } from '@/shared/math/cardinal';
import { fieldAdvice } from './field-advice';
import { sunText } from './sun-text';
import { targetText } from './target-text';

const READING = { field: 45, accuracy: 3, expected: null };

test('cardinals use Portuguese letters', () => {
  expect([0, 90, 180, 270, 315, 359].map(cardinal)).toEqual(['N', 'L', 'S', 'O', 'NO', 'N']);
});

test('the target says how much to turn and to which side', () => {
  expect(targetText(350, 10)).toBe('20° à direita');
  expect(targetText(10, 350)).toBe('20° à esquerda');
  expect(targetText(90.3, 90)).toBe('no rumo');
  expect(targetText(10, null)).toBe('-');
});

test('only a field unlike the one of the Earth gets a warning', () => {
  expect(fieldAdvice({ ...READING, field: null })).toBeNull();
  expect(fieldAdvice({ ...READING, field: 45 })).toBeNull();
  expect(fieldAdvice({ ...READING, field: 300 })).toContain('afaste de metal');
  expect(fieldAdvice({ ...READING, field: 5 })).toContain('afaste de metal');
});

test('the place narrows the expected field, and a low accuracy asks for calibration', () => {
  expect(fieldAdvice({ ...READING, expected: 23 })).toMatch(/afaste/);
  expect(fieldAdvice({ ...READING, accuracy: 1 })).toMatch(/desenhando um 8/);
});

test('the sun', () => {
  expect(sunText(null)).toBe('sem posição');
  expect(sunText({ azimuth: 90, altitude: 30 })).toBe('90° / 30° alt.');
  expect(sunText({ azimuth: 90, altitude: -3 })).toBe('abaixo do horizonte');
});
