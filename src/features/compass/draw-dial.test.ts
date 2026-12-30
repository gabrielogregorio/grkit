import { createRecordingPen } from '@test/recording-pen';
import { LIGHT } from '@/shared/theme/palette';
import { drawDial } from './draw-dial';

const SIZE = { width: 300, height: 300 };

test('north turns against the heading and the letters are in Portuguese', () => {
  const { pen, texts, turns } = createRecordingPen();
  drawDial(pen, SIZE, { heading: 90, target: null }, LIGHT);
  expect(texts).toEqual(['N', '30', '60', 'L', '120', '150', 'S', '210', '240', 'O', '300', '330']);
  expect(turns).toContain(-90);
});

test('the target only shows when there is one', () => {
  const without = createRecordingPen();
  drawDial(without.pen, SIZE, { heading: 0, target: null }, LIGHT);
  expect(without.colors).not.toContain(LIGHT.mark);
  const marked = createRecordingPen();
  drawDial(marked.pen, SIZE, { heading: 0, target: 40 }, LIGHT);
  expect(marked.colors).toContain(LIGHT.mark);
});
