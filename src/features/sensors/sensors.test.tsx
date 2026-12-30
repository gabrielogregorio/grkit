import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { answerPermissions } from '@test/permissions';
import type { Sensor } from '@/shared/phone/answers';
import { phone } from '@/shared/phone/phone';
import { factsOf, noticeFor } from './sensor-facts';
import { kindOf } from './sensor-kind';
import { SensorsScreen } from './sensors-screen';
import { statistics } from './statistics';

const sensorWith = (changes: Partial<Sensor>): Sensor => {
  const [first] = phone.sensors();
  if (!first) {
    throw new Error('no sensor');
  }

  return { ...first, ...changes };
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  answerPermissions(true);
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('lists every sensor with its values, and opens one to measure and record', async () => {
  await render(<SensorsScreen />);
  await advance(10);
  expect(screen.getByText(/^8 sensores liberados/)).toBeOnTheScreen();
  fakePhone.read(5, [321.4], 1);
  await advance(500);
  expect(screen.getByText('321 lux')).toBeOnTheScreen();

  await fireEvent.press(screen.getByText('Acelerômetro'));
  expect(nativePhone.sensorStart).toHaveBeenLastCalledWith(0, 0);
  await fireEvent.press(screen.getByText('Gravar CSV'));
  [1, 2, 3, 4].forEach((value, index) => fakePhone.read(1, [value, 0, 9.8], 1 + index / 100));
  await advance(300);
  expect(screen.getByText('9,800')).toBeOnTheScreen();
  expect(screen.getByText('2,500')).toBeOnTheScreen();
  expect(screen.getByText('100')).toBeOnTheScreen();
  expect(screen.getByText('Alta')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Parar e exportar'));
  expect(nativePhone.saveText).toHaveBeenCalledWith(
    expect.stringMatching(/^grkit-sensor-1-\d+\.csv$/),
    'text/csv',
    'time_s,x,y,z\n1.0000,1,0,9.8\n1.0100,2,0,9.8\n1.0200,3,0,9.8\n1.0300,4,0,9.8',
  );
  await fireEvent.press(screen.getByText('Fechar'));
  expect(screen.queryByText('Gravar CSV')).toBeNull();
});

test('says why a sensor is silent', () => {
  expect(noticeFor(sensorWith({}), true)).toBeNull();
  expect(noticeFor(sensorWith({}), false)).toMatch(/não liberou/);
  expect(noticeFor(sensorWith({ mode: 2 }), true)).toMatch(/uma vez só/);
  expect(noticeFor(sensorWith({ mode: 1 }), true)).toMatch(/quando o valor muda/);
});

test('an unknown sensor keeps the name of the maker', () => {
  expect(kindOf({ type: 99999, name: 'Hall IC' })).toEqual({ name: 'Hall IC', unit: '', axes: ['V1', 'V2', 'V3'] });
  const facts = Object.fromEntries(factsOf(sensorWith({ resolution: null, minDelay: 0, wakeUp: true, mode: 9 }), ''));
  expect(facts).toMatchObject({
    Resolução: '-',
    'Velocidade máxima': '-',
    'Acorda o celular': 'Sim',
    Funcionamento: '-',
  });
});

test('statistics', () => {
  expect(statistics([])).toBeNull();
  expect(statistics([2, 4])).toEqual({ minimum: 2, maximum: 4, mean: 3, deviation: 1 });
});
