import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import type { TapPlan } from '@/shared/phone/answers';
import { tapsSetting } from './settings';
import { summaryOf } from './summary-of';
import { fromPlan, toPlan } from './tap-form';
import { TapsScreen } from './taps-screen';

const PLAN: TapPlan = {
  mode: 'sequence',
  delay: 0,
  interval: 250,
  jitter: 30,
  press: 60,
  cyclePause: 1500,
  maxCycles: 12,
  maxMillis: 0,
};
const lastPlan = (): unknown => {
  const [plan] = nativePhone.tapConfigure.mock.lastCall ?? [];

  return JSON.parse(String(plan));
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  tapsSetting.reset();
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('the page and the floating panel agree on every setting', () => {
  const usual = tapsSetting.read();
  const plans: TapPlan[] = [
    PLAN,
    { ...PLAN, mode: 'hold', delay: 2500, interval: 5000, press: 3000, cyclePause: 0, maxCycles: 0, maxMillis: 90000 },
    { ...PLAN, mode: 'single', interval: 120000, cyclePause: 0, maxCycles: 0 },
  ];
  plans.forEach((plan) => expect(toPlan(fromPlan(plan, usual))).toEqual(plan));
  expect(fromPlan(null, usual)).toBe(usual);
});

test('keeps what the plan does not carry', () => {
  const form = { ...tapsSetting.read(), interval: 1500, unit: 'ms' as const, times: 7, press: { swipe: 900 } };
  expect(fromPlan({ ...toPlan(form), mode: 'hold', press: 2000 }, form)).toMatchObject({
    unit: 'ms',
    times: 7,
    press: { swipe: 900, hold: 2000 },
  });
});

test('says the plan in one sentence', () => {
  const form = tapsSetting.read();
  expect(summaryOf(form)).toBe('Começa 3 s depois de Começar, uma vez a cada 1,0 s, até você parar.');
  expect(summaryOf({ ...form, interval: 0.1, stop: 'times', mode: 'sequence' })).toMatch(
    /10,0 por segundo, e para depois de 100 voltas/,
  );
  expect(summaryOf({ ...form, stop: 'time', minutes: 2.5 })).toMatch(/2,5 min/);
});

test('asks for the permission, then shows and hides the bar', async () => {
  await render(<TapsScreen />);
  await fireEvent.press(screen.getByText('Abrir Acessibilidade'));
  expect(nativePhone.openSettings).toHaveBeenCalledWith('accessibility');
  fakePhone.answer({ tapState: { enabled: true, shown: false, edits: 0 } });
  await advance(600);
  await fireEvent.press(screen.getByText('Mostrar a barra na tela'));
  expect(nativePhone.tapShow).toHaveBeenLastCalledWith(true);
  fakePhone.answer({ tapState: { enabled: true, shown: true, edits: 0 } });
  await advance(600);
  await fireEvent.press(screen.getByText('Esconder a barra'));
  expect(nativePhone.tapShow).toHaveBeenLastCalledWith(false);
});

test('every change goes to the service, and what is typed only counts when finished', async () => {
  await render(<TapsScreen />);
  const type = async (label: string, text: string): Promise<void> => {
    await fireEvent.changeText(screen.getByLabelText(label), text);
    await fireEvent(screen.getByLabelText(label), 'endEditing');
  };
  await fireEvent.press(screen.getByText('Em sequência'));
  await fireEvent.changeText(screen.getByLabelText('Intervalo'), '2');
  expect(lastPlan()).toMatchObject({ mode: 'sequence', interval: 1000 });
  await type('Intervalo', '2,5');
  await type('Espera pra começar (s)', '-4');
  await type('Duração do toque (ms)', '80');
  await type('Variação (± ms)', 'x');
  await type('Pausa entre voltas (s)', '1');
  await fireEvent.press(screen.getByText('Por vezes'));
  await type('Quantas voltas', '9');
  expect(lastPlan()).toEqual({
    mode: 'sequence',
    delay: 0,
    interval: 2500,
    jitter: 0,
    press: 80,
    cyclePause: 1000,
    maxCycles: 9,
    maxMillis: 0,
  });
  await fireEvent.press(screen.getByText('Por tempo'));
  await type('Quantos minutos', '2');
  await fireEvent.press(screen.getByText('ms'));
  expect(lastPlan()).toMatchObject({ maxMillis: 120000, interval: 3 });
});

test('takes what was changed in the floating panel', async () => {
  await render(<TapsScreen />);
  fakePhone.answer({ tapState: { enabled: true, shown: true, edits: 1 }, tapPlan: PLAN });
  await advance(600);
  expect(tapsSetting.read()).toMatchObject({ mode: 'sequence', interval: 250, unit: 'ms', times: 12 });
});

test('the test area measures the pace', async () => {
  await render(<TapsScreen />);
  const pad = screen.getByText('Área de teste: ponha um ponto aqui');
  await fireEvent(pad, 'pressIn');
  expect(screen.getByText('1 toque, 0,0 por segundo')).toBeOnTheScreen();
  await act(() => jest.advanceTimersByTime(500));
  await fireEvent(screen.getByText(/1 toque/), 'pressIn');
  expect(screen.getByText('2 toques, 2,0 por segundo')).toBeOnTheScreen();
});
