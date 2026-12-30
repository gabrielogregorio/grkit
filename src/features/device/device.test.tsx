import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { phone } from '@/shared/phone/phone';
import { batteryFacts } from './battery-facts';
import { DeviceScreen } from './device-screen';

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('follows the battery and exports the sheet', async () => {
  await render(<DeviceScreen />);
  expect(screen.getByText('-300 mA')).toBeOnTheScreen();
  expect(screen.getByText('3.750 mAh')).toBeOnTheScreen();
  expect(screen.getByText('8,0 GB, 3,0 GB livre')).toBeOnTheScreen();
  expect(screen.getByText('Não tem')).toBeOnTheScreen();
  fakePhone.answer({
    battery: { level: 81, voltage: 4.2, plugged: 1, status: 2, health: 2, current: 1500, charge: 0 },
  });
  await advance(1000);
  expect(screen.getByText('Carregando')).toBeOnTheScreen();
  expect(screen.getByText('6,30 W')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Exportar ficha'));
  expect(nativePhone.saveText).toHaveBeenCalledWith(
    'grkit-aparelho.txt',
    'text/plain',
    expect.stringMatching(/Modelo: marca Modelo 1[^]*Corrente: 1\.500 mA/),
  );
});

test('a phone that tells nothing gets dashes', () => {
  fakePhone.answer({ battery: {} });
  const values = Object.fromEntries(batteryFacts(phone.battery()));
  expect(values).toMatchObject({ Estado: '-', Tensão: '- V', 'Capacidade cheia estimada': '-' });
});
