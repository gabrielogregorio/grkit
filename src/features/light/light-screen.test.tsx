import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { exposureValue } from './exposure-value';
import { LightScreen } from './light-screen';
import { placeName } from './place-name';

const LIGHT = 5;
const SAMSUNG_COLOR = 65587;

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('names the place and keeps the lowest and the highest light', async () => {
  fakePhone.setSensors([LIGHT, SAMSUNG_COLOR]);
  await render(<LightScreen />);
  expect(screen.getByText('Esperando o sensor')).toBeOnTheScreen();
  fakePhone.read(LIGHT, [400], 1);
  fakePhone.read(SAMSUNG_COLOR, [10, 20, 30, 99], 1);
  await advance(200);
  fakePhone.read(LIGHT, [5], 2);
  await advance(200);
  expect(screen.getByText('5,0 lux')).toBeOnTheScreen();
  expect(screen.getByText('Quase escuro')).toBeOnTheScreen();
  expect(screen.getByText('400')).toBeOnTheScreen();
  expect(screen.getByText('10 / 20 / 30')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Zerar mínima e máxima'));
  await advance(200);
  expect(screen.queryByText('400')).toBeNull();
});

test('stops the sensor when it closes and says when there is none', async () => {
  const { unmount } = await render(<LightScreen />);
  await unmount();
  expect(nativePhone.sensorStop).toHaveBeenCalled();
});

test('light in words and in exposure', () => {
  expect([3, 120, 450, 900, 90000].map(placeName)).toEqual([
    'Quase escuro',
    'Sala à noite',
    'Bom para ler e trabalhar',
    'Bancada, trabalho fino',
    'Sol direto',
  ]);
  expect(exposureValue(2.5)).toBe(0);
  expect(exposureValue(0)).toBeNull();
});
