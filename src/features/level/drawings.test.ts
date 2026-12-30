import { createRecordingPen } from '@test/recording-pen';
import type { Axes } from '@/shared/math/types';
import { LIGHT } from '@/shared/theme/palette';
import { drawStanding } from './draw-standing';
import { drawVials } from './draw-vials';
import { readLevel } from './read-level';
import { NO_OFFSETS } from './settings';
import { slopeText } from './slope-text';
import { vialsLayout } from './vials-layout';

const SIZE = { width: 360, height: 520 };
const show = (degrees: number) => slopeText(degrees, 'degrees');
const read = (gravity: Axes) => readLevel(gravity, NO_OFFSETS, null);

function standing(gravity: Axes, plumb: boolean) {
  const record = createRecordingPen();
  drawStanding(record.pen, SIZE, read(gravity), { plumb, show, palette: LIGHT });

  return record;
}

test('the vials turn green when level', () => {
  const level = createRecordingPen();
  drawVials(level.pen, SIZE, read([0, 0, 1]), { range: 10, show, palette: LIGHT });
  expect(level.colors.filter((color) => color === LIGHT.ok)).toHaveLength(3);
  expect(level.texts).toEqual(['0,0°', 'lados: nivelado', 'ponta e base: nivelado']);
  const crooked = createRecordingPen();
  drawVials(crooked.pen, SIZE, read([1, 1, 2]), { range: 10, show, palette: LIGHT });
  expect(crooked.colors).not.toContain(LIGHT.ok);
});

test('the board follows the edge that is down', () => {
  const { pen, turns } = createRecordingPen();
  drawVials(pen, SIZE, read([1, 0, 0]), { range: 10, show, palette: LIGHT });
  expect(turns[0]).toBe(90);
});

test.each([SIZE, { width: 520, height: 300 }])('the round vial and the numbers fit in $width x $height', (size) => {
  const { center, radius, text } = vialsLayout(size);
  expect(center.x + radius).toBeLessThanOrEqual(size.width);
  expect(center.y + radius).toBeLessThanOrEqual(size.height);
  expect(text.x).toBeLessThan(size.width);
  expect(text.y + 68).toBeLessThanOrEqual(size.height);
});

test('lying down, the standing views ask to lift the phone', () => {
  expect(standing([0, 0, 1], false).texts).toContain('Levante o celular');
});

test('horizon and plumb line show the deviation', () => {
  expect(standing([0, 1, 0], false).texts).toEqual(['0,0°', 'nivelado']);
  expect(standing([0, 1, 0], true).colors).toContain(LIGHT.ok);
  const crooked = standing([1, 2, 0], true);
  expect(crooked.texts[0]).toBe('26,6°');
  expect(crooked.colors).toContain(LIGHT.accent);
});
