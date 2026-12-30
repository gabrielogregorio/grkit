import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { DeviceMotion, Magnetometer } from '@test/fake-sensors';
import { CompassScreen } from './compass-screen';
import { targetSetting } from './settings';

const EAST = { rotation: { alpha: -Math.PI / 2, beta: 0, gamma: 0, timestamp: 1 } };

beforeEach(() => targetSetting.reset());
afterEach(() => DeviceMotion.setAvailable(true));

test('shows the direction, warns about metal and keeps a target', async () => {
  await render(<CompassScreen />);
  await act(() => {
    DeviceMotion.emit({});
    DeviceMotion.emit(EAST);
    Magnetometer.emit({ x: 0, y: 300, z: 0, timestamp: 1 });
  });
  expect(screen.getByText('90°')).toBeOnTheScreen();
  expect(screen.getByText('L')).toBeOnTheScreen();
  expect(screen.getByText('300 µT')).toBeOnTheScreen();
  expect(screen.getByText(/afaste de metal/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Marcar rumo'));
  expect(targetSetting.read()).toBeCloseTo(90);
  await fireEvent.press(screen.getByText('Limpar rumo 90°'));
  expect(targetSetting.read()).toBeNull();
});

test('stops listening when the screen closes', async () => {
  const { unmount } = await render(<CompassScreen />);
  expect(DeviceMotion.listening()).toBe(true);
  await unmount();
  expect(DeviceMotion.listening()).toBe(false);
});

test('says so when the phone has no sensor', async () => {
  DeviceMotion.setAvailable(false);
  await render(<CompassScreen />);
  expect(await screen.findByText(/não tem os sensores/)).toBeOnTheScreen();
});
