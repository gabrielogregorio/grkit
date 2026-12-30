import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { fakePhone } from '@test/fake-phone';
import { answerPermissions } from '@test/permissions';
import { sessionAt } from './session';
import { heightSetting, sessionSetting } from './settings';
import { StepsScreen } from './steps-screen';
import { Cadence, walkedKilometers } from './walk';

const DETECTOR = 18;
const COUNTER = 19;

beforeEach(() => {
  jest.useFakeTimers();
  sessionSetting.reset();
  heightSetting.reset();
  answerPermissions(true);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  fakePhone.reset();
});

test('counts from the start of the session', async () => {
  await render(<StepsScreen />);
  await advance(10);
  fakePhone.read(COUNTER, [1000], 1);
  await advance(400);
  fakePhone.read(COUNTER, [1500], 300);
  [300, 300.5, 301, 301.5].forEach((second) => fakePhone.read(DETECTOR, [1], second));
  await advance(400);
  expect(screen.getByText('500 passos')).toBeOnTheScreen();
  expect(screen.getByText('0,35 km')).toBeOnTheScreen();
  expect(screen.getByText('120/min')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Começar do zero'));
  await advance(400);
  expect(screen.getByText('0 passos')).toBeOnTheScreen();
});

test('keeps the height inside what a person measures', async () => {
  await render(<StepsScreen />);
  const field = screen.getByLabelText(/Sua altura/);
  await fireEvent.changeText(field, '999');
  await fireEvent(field, 'endEditing');
  expect(heightSetting.read()).toBe(230);
  await fireEvent.changeText(field, '');
  await fireEvent(field, 'endEditing');
  expect(heightSetting.read()).toBe(170);
});

test('says so when the permission is refused', async () => {
  answerPermissions(false);
  await render(<StepsScreen />);
  await advance(10);
  expect(screen.getByText(/precisa da permissão/)).toBeOnTheScreen();
});

test('a phone that restarted does not count backwards', () => {
  const session = { start: 5000, at: 100, pending: false };
  expect(sessionAt(session, 5100, 900)).toBe(session);
  expect(sessionAt(session, 20, 900)).toEqual({ start: 20, at: 900, pending: false });
  expect(sessionAt({ ...session, pending: true }, 7000, 900)).toEqual({ start: 7000, at: 100, pending: false });
});

test('distance and pace', () => {
  expect(walkedKilometers(1000, 170)).toBeCloseTo(0.7038);
  const cadence = new Cadence();
  [0, 1, 2].forEach((second) => cadence.step(second, second * 1000));
  expect(cadence.read(2500)).toBe(60);
  expect(cadence.read(9000)).toBeNull();
});
