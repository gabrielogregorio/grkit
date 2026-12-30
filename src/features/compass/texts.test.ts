import { cardinal } from './cardinal';
import { fieldAdvice } from './field-advice';
import { targetText } from './target-text';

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
  expect(fieldAdvice(null)).toBeNull();
  expect(fieldAdvice(45)).toBeNull();
  expect(fieldAdvice(300)).toContain('afaste de metal');
  expect(fieldAdvice(5)).toContain('afaste de metal');
});
