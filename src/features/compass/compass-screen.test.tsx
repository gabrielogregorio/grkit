import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { fakePhone } from '@test/fake-phone';
import { DeviceMotion } from '@test/fake-sensors';
import { advance } from '@test/advance';
import { lastPlaceSetting } from '@/shared/location/last-place';
import { CompassScreen } from './compass-screen';
import { northSetting, targetSetting } from './settings';

const EAST = { rotation: { alpha: -Math.PI / 2, beta: 0, gamma: 0, timestamp: 1 } };

beforeEach(() => {
  jest.useFakeTimers();
  [targetSetting, northSetting, lastPlaceSetting].forEach((setting) => setting.reset());
});
afterEach(() => {
  jest.useRealTimers();
  DeviceMotion.setAvailable(true);
  fakePhone.reset();
});

test('shows the direction, warns about metal and keeps a target', async () => {
  await render(<CompassScreen />);
  await act(() => {
    DeviceMotion.emit({});
    DeviceMotion.emit(EAST);
  });
  fakePhone.read(2, [0, 300, 0], 1);
  await advance(50);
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

test('knows the true north and the sun from the position', async () => {
  const push = jest.spyOn(router, 'push').mockReturnValue(undefined);
  jest.setSystemTime(Date.UTC(2026, 11, 30, 15));
  await render(<CompassScreen />);
  await act(() => DeviceMotion.emit(EAST));
  await fireEvent.press(screen.getByText('Norte verdadeiro'));
  expect(push).toHaveBeenCalledWith('/map');
  await act(() =>
    lastPlaceSetting.write({ latitude: -21, longitude: -50, altitude: 0, accuracy: null, source: 'map' }),
  );
  expect(screen.getByText('69°')).toBeOnTheScreen();
  expect(screen.getByText('-21,0°')).toBeOnTheScreen();
  expect(screen.getByText(/° alt\.$/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Posição'));
  expect(push).toHaveBeenCalledTimes(2);
});

test('says when the phone does not tell the error', async () => {
  await render(<CompassScreen />);
  expect(screen.getByText('não informado')).toBeOnTheScreen();
});
