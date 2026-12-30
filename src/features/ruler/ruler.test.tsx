import { fireEvent, render, screen } from '@testing-library/react-native';
import { createRecordingPen } from '@test/recording-pen';
import { layoutEvent, touchEvent } from '@test/touch';
import { DARK } from '@/shared/theme/palette';
import { drawAngle } from './draw-angle';
import { drawArea } from './draw-area';
import { drawLength } from './draw-length';
import { grabbedHandle, startingHandles, withHandle } from './handles';
import { RulerScreen } from './ruler-screen';
import { modeSetting, scaleSetting } from './settings';

const SIZE = { width: 400, height: 700 };
const UNIT = 6;

test('measures length, area and angle', () => {
  const { pen, texts } = createRecordingPen();
  drawLength(pen, SIZE, startingHandles('length', SIZE, UNIT), UNIT, DARK);
  expect(texts).toEqual(expect.arrayContaining(['1', '11', '1"', '4"', '5,00 cm', '1,97 pol']));
  const corners = [
    { x: 0, y: 0 },
    { x: 180, y: 240 },
    { x: 0, y: 0 },
  ] as const;
  drawArea(pen, corners, UNIT, DARK);
  expect(texts).toEqual(expect.arrayContaining(['3,00 x 4,00 cm', 'área 12,0 cm²', 'diagonal 5,00 cm']));
  drawAngle(
    pen,
    [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 100, y: 0 },
    ],
    DARK,
  );
  expect(texts).toEqual(expect.arrayContaining(['90,0°', 'suplemento 90,0°']));
});

test('takes the nearest handle and moves only that one', () => {
  const handles = startingHandles('length', SIZE, UNIT);
  expect(grabbedHandle('length', handles, { x: 10, y: 350 })).toBe(1);
  expect(grabbedHandle('length', handles, { x: 10, y: 600 })).toBeNull();
  const angle = startingHandles('angle', SIZE, UNIT);
  expect(grabbedHandle('angle', angle, angle[2])).toBe(2);
  const place = { x: 1, y: 2 };
  expect([0, 1, 2].map((position) => withHandle(angle, position, place).indexOf(place))).toEqual([0, 1, 2]);
});

test('drags a handle', async () => {
  modeSetting.reset();
  scaleSetting.reset();
  await render(<RulerScreen />);
  const board = screen.getByTestId('ruler-board');
  await fireEvent(board, 'layout', layoutEvent(SIZE.width, SIZE.height));
  await fireEvent(board, 'responderGrant', touchEvent({ x: 20, y: 380 }));
  await fireEvent(board, 'responderMove', touchEvent({ x: 20, y: 500 }));
  await fireEvent(board, 'responderRelease', touchEvent({ x: 20, y: 500 }));
  await fireEvent(board, 'responderGrant', touchEvent({ x: 20, y: 690 }));
  await fireEvent(board, 'responderMove', touchEvent({ x: 20, y: 100 }));
  expect(board).toBeOnTheScreen();
});

test('changes the mode and keeps the calibration', async () => {
  modeSetting.reset();
  scaleSetting.reset();
  await render(<RulerScreen />);
  await fireEvent.press(screen.getByText('Área'));
  expect(modeSetting.read()).toBe('area');
  await fireEvent.press(screen.getByText('Ângulo'));
  await fireEvent.press(screen.getByText('Calibrar com um cartão'));
  await fireEvent(screen.getByLabelText('Ajuste da escala'), 'accessibilityAction', {
    nativeEvent: { actionName: 'increment' },
  });
  await fireEvent.press(screen.getByText('Salvar'));
  expect(scaleSetting.read()).toBeCloseTo(1.001);
});
