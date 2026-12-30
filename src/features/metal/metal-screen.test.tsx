import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { MetalScreen } from './metal-screen';
import { metalSetting } from './settings';

const MAGNETIC = 2;
let seconds = 0;

async function field(total: number, forSeconds: number): Promise<void> {
  for (const end = seconds + forSeconds; seconds < end; seconds += 0.05) {
    fakePhone.read(MAGNETIC, [total, 0, 0], seconds);
    await advance(50);
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  metalSetting.reset();
  seconds = 0;
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('finds metal, beeps and can be zeroed on it', async () => {
  await render(<MetalScreen />);
  expect(screen.getByText(/Lendo o ambiente/)).toBeOnTheScreen();
  await field(46, 1.5);
  expect(screen.getByText('Nada por perto')).toBeOnTheScreen();
  expect(nativePhone.playTone).not.toHaveBeenCalled();
  await field(120, 1);
  expect(screen.getByText('Metal por perto')).toBeOnTheScreen();
  expect(nativePhone.playTone).toHaveBeenCalled();
  expect(nativePhone.vibrate).toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Zerar aqui'));
  await field(120, 1.5);
  expect(screen.getByText('Nada por perto')).toBeOnTheScreen();
});

test('learns the limit of the place', async () => {
  await render(<MetalScreen />);
  await fireEvent.press(screen.getByText('Ajustar sozinho'));
  await field(46, 1.5);
  await fireEvent.press(screen.getByText('Ajustar sozinho'));
  await field(46, 2);
  expect(screen.getByText(/longe de metal: \d s/)).toBeOnTheScreen();
  await field(46, 7);
  expect(metalSetting.read().threshold).toBe(3);
});

test('keeps the options and goes back to the usual ones', async () => {
  await render(<MetalScreen />);
  await fireEvent.press(screen.getByText('+ 1'));
  await fireEvent.press(screen.getByText('Som'));
  await fireEvent.press(screen.getByText('Ignorar giro do celular'));
  await fireEvent.press(screen.getByText('Acompanhar o ambiente aos poucos'));
  await fireEvent.press(screen.getByText('Vibrar'));
  expect(metalSetting.read()).toEqual({
    threshold: 16,
    ignoreTurns: false,
    follow: false,
    sound: false,
    vibrate: false,
  });
  await fireEvent.press(screen.getByText('− 1'));
  await fireEvent.press(screen.getByText('Voltar ao padrão'));
  expect(metalSetting.read()).toMatchObject({ threshold: 15, sound: true });
});
