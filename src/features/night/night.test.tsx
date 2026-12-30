import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { lastPlaceSetting } from '@/shared/location/last-place';
import { NightScreen } from './night-screen';
import { nightSetting } from './settings';
import { minuteText, statusText, toneName } from './texts';

const lastPlan = (): unknown => {
  const [plan] = nativePhone.nightConfigure.mock.lastCall ?? [];

  return JSON.parse(String(plan));
};
const raise = (label: string) =>
  fireEvent(screen.getByLabelText(label), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  nightSetting.reset();
  lastPlaceSetting.reset();
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('shows whole while open, and turns on and off', async () => {
  const { unmount } = await render(<NightScreen />);
  expect(nativePhone.nightPreview).toHaveBeenLastCalledWith(true);
  expect(screen.getByText('Abrir Acessibilidade')).toBeOnTheScreen();
  fakePhone.answer({ nightState: { allowed: true, enabled: false, strength: 0, blueCut: 0.4 } });
  await advance(300);
  await fireEvent.press(screen.getByText('Ligar filtro'));
  expect(nativePhone.nightEnable).toHaveBeenLastCalledWith(true);
  fakePhone.answer({ nightState: { allowed: true, enabled: true, strength: 1, blueCut: 0.4 } });
  await advance(300);
  expect(screen.getByText('Ligado.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Desligar filtro'));
  expect(nativePhone.nightEnable).toHaveBeenLastCalledWith(false);
  await unmount();
  expect(nativePhone.nightPreview).toHaveBeenLastCalledWith(false);
});

test('presets and sliders reach the filter', async () => {
  await render(<NightScreen />);
  await fireEvent.press(screen.getByText('Vermelho'));
  expect(lastPlan()).toMatchObject({ mode: 'manual', tone: 1, intensity: 1, dim: 0.4 });
  await fireEvent.press(screen.getByText('Leve'));
  await raise('Cor');
  await raise('Intensidade');
  await raise('Escurecer');
  expect(lastPlan()).toMatchObject({ tone: 0.16, intensity: 0.46, dim: 0.01 });
});

test('follows the clock or the sun', async () => {
  const push = jest.spyOn(router, 'push').mockReturnValue(undefined);
  await render(<NightScreen />);
  await fireEvent.press(screen.getByText('Por horário'));
  await fireEvent.press(screen.getByText('Liga às 20:00'));
  await raise('Hora');
  await raise('Minuto');
  await fireEvent.press(screen.getByText('Pronto'));
  await fireEvent.press(screen.getByText('Desliga às 06:00'));
  await raise('Hora');
  await fireEvent.press(screen.getByText('Pronto'));
  await fireEvent.press(screen.getByLabelText('Entrar e sair aos poucos'));
  expect(lastPlan()).toMatchObject({ mode: 'hours', start: 1265, end: 420, fade: 0 });
  await fireEvent.press(screen.getByText('Pelo sol'));
  await fireEvent.press(screen.getByText('Escolher posição'));
  expect(push).toHaveBeenCalledWith('/map');
  await act(() =>
    lastPlaceSetting.write({ latitude: -21, longitude: -50, altitude: 0, accuracy: null, source: 'gps' }),
  );
  expect(screen.getByText(/com a posição pelo GPS/)).toBeOnTheScreen();
  expect(lastPlan()).toMatchObject({ mode: 'sun', latitude: -21, longitude: -50 });
});

test('texts', () => {
  expect([0, 30, 60, 90].map(toneName)).toEqual(['âmbar claro', 'âmbar', 'laranja', 'vermelho']);
  expect(minuteText(65)).toBe('01:05');
  const on = { allowed: true, enabled: true, blueCut: 0 };
  expect(statusText({ ...on, strength: 0 }, 'sun')).toMatch(/fora do horário/);
  expect(statusText({ ...on, strength: 0.5 }, 'sun')).toMatch(/em 50%/);
  expect(statusText({ ...on, strength: 1 }, 'hours')).toMatch(/no máximo/);
});
