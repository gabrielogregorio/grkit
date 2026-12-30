import { becameLevel, readLevel } from './read-level';
import { NO_OFFSETS } from './settings';
import { settle } from './settle';
import { edgeText, frontText, sidesText } from './side-texts';

const show = (degrees: number) => Math.abs(degrees).toFixed(0);
const tilted = (x: number, y: number, z: number) => readLevel([x, y, z], NO_OFFSETS, null);

test('leaving the level takes more than entering it', () => {
  expect(settle(0.3, false)).toBe(false);
  expect(settle(0.3, true)).toBe(true);
});

test('only reaching the level counts as news', () => {
  const crooked = tilted(0.2, 0.2, 1);
  const level = tilted(0, 0, 1);
  expect(becameLevel(crooked, level)).toBe(true);
  expect(becameLevel(level, level)).toBe(false);
  expect(becameLevel(null, crooked)).toBe(false);
});

test('texts say which side is higher', () => {
  expect(sidesText(tilted(0, 0, 1), show)).toBe('lados: nivelado');
  expect(sidesText(tilted(1, 0, 2), show)).toBe('direita mais alta 27');
  expect(sidesText(tilted(-1, 0, 2), show)).toBe('esquerda mais alta 27');
  expect(frontText(tilted(0, 0, 1), show)).toBe('ponta e base: nivelado');
  expect(frontText(tilted(0, 1, 2), show)).toBe('ponta mais alta 27');
  expect(frontText(tilted(0, -1, 2), show)).toBe('base mais alta 27');
});

test('texts of the phone standing talk about the wall', () => {
  expect(frontText(tilted(0, 1, 0), show)).toBe('frente e trás: no prumo');
  expect(frontText(tilted(0, 2, 1), show)).toBe('caindo pra trás 27');
  expect(frontText(tilted(0, 2, -1), show)).toBe('caindo pra frente 27');
  expect(edgeText(tilted(0, 1, 0))).toBe('nivelado');
  expect(edgeText(tilted(1, 2, 0))).toBe('lado direito mais alto');
  expect(edgeText(tilted(-1, 2, 0))).toBe('lado esquerdo mais alto');
});
