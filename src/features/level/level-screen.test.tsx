import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Accelerometer } from '@test/fake-sensors';
import { LevelScreen } from './level-screen';
import { feedbackSetting, offsetsSetting, unitSetting, viewSetting } from './settings';

let clock = 0;

/** Far apart in time, so the smoothing starts over and the reading is exact. */
const tilt = (x: number, y: number, z: number) =>
  act(() => {
    clock += 10;
    Accelerometer.emit({ x, y, z, timestamp: clock });
  });
const layout = () =>
  fireEvent(screen.getByRole('image'), 'layout', { nativeEvent: { layout: { width: 360, height: 520 } } });

beforeEach(() => {
  [viewSetting, unitSetting, feedbackSetting, offsetsSetting].forEach((setting) => setting.reset());
  jest.mocked(Haptics.impactAsync).mockClear();
});
afterEach(() => Accelerometer.setAvailable(true));

test('follows the phone and vibrates when it gets level', async () => {
  await render(<LevelScreen />);
  await layout();
  await tilt(1, 0, 2);
  expect(screen.getByLabelText(/^direita mais alta 26,6°/)).toBeOnTheScreen();
  await tilt(0, 0, 1);
  expect(screen.getByLabelText(/^lados: nivelado/)).toBeOnTheScreen();
  expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
});

test('held, the reading stays; without feedback, it does not vibrate', async () => {
  await render(<LevelScreen />);
  await fireEvent.press(screen.getByText('Vibrar'));
  await tilt(1, 0, 2);
  await fireEvent.press(screen.getByText('Travar'));
  await tilt(0, 0, 1);
  expect(screen.getByLabelText(/^direita mais alta/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Travar'));
  await tilt(0, 0, 1);
  expect(screen.getByLabelText(/^lados: nivelado/)).toBeOnTheScreen();
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
});

test('changes the view and the unit', async () => {
  await render(<LevelScreen />);
  await layout();
  await fireEvent.press(screen.getByText('Fio de prumo'));
  await fireEvent.press(screen.getByText('%'));
  expect(viewSetting.read()).toBe('plumb');
  expect(unitSetting.read()).toBe('percent');
  expect(screen.queryByText('Fino 3°')).toBeNull();
});

test('two readings calibrate, and the factory value comes back', async () => {
  await render(<LevelScreen />);
  await tilt(0.02, 0, 1);
  await fireEvent.press(screen.getByText('Calibrar'));
  await fireEvent.press(screen.getByText('Ler'));
  expect(screen.getByText(/^2 de 2/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Ler'));
  expect(offsetsSetting.read().x).toBeCloseTo(1.15, 2);
  await fireEvent.press(screen.getByText('Calibrar'));
  await fireEvent.press(screen.getByText('Voltar ao padrão de fábrica'));
  expect(offsetsSetting.read()).toEqual({ x: 0, y: 0, edge: 0 });
});

test('says so when the phone has no accelerometer', async () => {
  Accelerometer.setAvailable(false);
  await render(<LevelScreen />);
  expect(await screen.findByText(/não tem acelerômetro/)).toBeOnTheScreen();
});
