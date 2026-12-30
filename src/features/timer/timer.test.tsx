import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { nativePhone } from '@test/fake-phone';
import { answerPermissions } from '@test/permissions';
import { toast } from '@/shared/ui/toast';
import { timersSetting } from './settings';
import { nextId, pausedOrResumed, repeated, withOneMoreMinute } from './timer';
import { TimerScreen } from './timer-screen';
import { typeDigit, typedDuration, typedText } from './typed-time';

const TIMER = { id: 3, label: 'arroz', duration: 60000, endsAt: 100000, remaining: null };

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  timersSetting.reset();
  answerPermissions(true);
});
afterEach(() => jest.useRealTimers());

test('types a time, rings through the system and can be repeated', async () => {
  await render(<TimerScreen />);
  for (const key of ['5', '9', 'Apagar']) {
    await fireEvent.press(screen.getByLabelText(key));
  }
  await fireEvent.changeText(screen.getByLabelText('Nome (opcional)'), ' ovo ');
  await fireEvent.press(screen.getByText('Iniciar'));
  await advance(250);
  expect(nativePhone.timerSet).toHaveBeenCalledWith(1, expect.any(Number), 'ovo');
  expect(screen.getByText('00:05')).toBeOnTheScreen();
  await advance(5000);
  expect(screen.getByText('Terminou')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Repetir'));
  await advance(250);
  expect(screen.getByText('00:05')).toBeOnTheScreen();
});

test('pauses, adds a minute and removes', async () => {
  await render(<TimerScreen />);
  await fireEvent.press(screen.getByText('3 min'));
  await advance(250);
  expect(screen.getByText('Timer de 03:00')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Pausar'));
  expect(nativePhone.timerCancel).toHaveBeenCalledWith(1);
  await advance(60000);
  await fireEvent.press(screen.getByText('+1 min'));
  expect(screen.getByText('04:00')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Seguir'));
  expect(nativePhone.timerSet).toHaveBeenCalledTimes(2);
  await fireEvent.press(screen.getByText('Remover'));
  expect(timersSetting.read()).toEqual([]);
});

test('asks for a time and tells when it will not ring', async () => {
  answerPermissions(false);
  nativePhone.timerSet.mockReturnValueOnce(false);
  await render(<TimerScreen />);
  await fireEvent.press(screen.getByText('Iniciar'));
  await fireEvent.press(screen.getByText('1 min'));
  await advance(10);
  expect(jest.mocked(toast).mock.calls.map(([message]) => message)).toEqual([
    'Digite o tempo primeiro.',
    'Sem permissão de notificação o timer não toca.',
    expect.stringContaining('O Android bloqueou'),
  ]);
});

test('digits enter from the right', () => {
  expect(['0', '5', '3', '0'].reduce(typeDigit, '')).toBe('530');
  expect(typedText('530')).toBe('00:05:30');
  expect(typedDuration('530')).toBe(330000);
  expect(typedDuration('10000')).toBe(3600000);
});

test('the rules of a timer', () => {
  const paused = pausedOrResumed(TIMER, 70000);
  expect(paused.remaining).toBe(30000);
  expect(withOneMoreMinute(paused).remaining).toBe(90000);
  expect(pausedOrResumed(paused, 200000)).toEqual({ ...TIMER, endsAt: 230000 });
  expect(withOneMoreMinute(TIMER).endsAt).toBe(160000);
  expect(repeated(paused, 0)).toEqual({ ...TIMER, endsAt: 60000 });
  expect(nextId([TIMER])).toBe(4);
});
