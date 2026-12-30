import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { nativePhone } from '@test/fake-phone';
import { createRecordingPen } from '@test/recording-pen';
import { layoutEvent, touchEvent } from '@test/touch';
import { drawShades } from './draw-shades';
import { drawSharpness } from './draw-sharpness';
import { FrameMeter } from './frame-meter';
import { ScreensScreen } from './screens-screen';

const stage = () => screen.getByTestId('stage');

async function open(name: string): Promise<void> {
  await render(<ScreensScreen />);
  await fireEvent.press(screen.getByText(name));
  await fireEvent(stage(), 'layout', layoutEvent(80, 80));
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

test.each([
  ['Pixels mortos', 'Imagem 2 de 9'],
  ['Tela marcada (burn-in)', 'Imagem 2 de 6'],
  ['Degradê', 'Imagem 2 de 5'],
  ['Preto e branco extremos', 'Imagem 2 de 2'],
  ['Nitidez', 'Imagem 1 de 1'],
])('%s goes to the next picture and leaves', async (name, second) => {
  await open(name);
  expect(nativePhone.window).toHaveBeenLastCalledWith('portrait', true);
  expect(nativePhone.brightness).toHaveBeenLastCalledWith(1);
  await fireEvent(screen.getByLabelText(/^Imagem 1/), 'layout', layoutEvent(80, 80));
  await fireEvent(stage(), 'touchStart', touchEvent({ x: 10, y: 10 }));
  await fireEvent(stage(), 'touchMove', touchEvent({ x: 20, y: 10 }));
  expect(screen.getByLabelText(second)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Sair'));
  expect(screen.queryByTestId('stage')).toBeNull();
  expect(nativePhone.brightness).toHaveBeenLastCalledWith(-1);
});

test('the hint leaves the way of what is being looked at', async () => {
  await open('Pixels mortos');
  expect(screen.getByText(/ponto aceso/)).toBeOnTheScreen();
  await advance(2600);
  expect(screen.queryByText(/ponto aceso/)).toBeNull();
});

test('touch passes when every cell was painted', async () => {
  await open('Toque na tela inteira');
  await fireEvent(screen.getByLabelText('Área de toque'), 'layout', layoutEvent(80, 80));
  await fireEvent(stage(), 'touchStart', touchEvent({ x: 10, y: 10 }));
  expect(screen.getByText('25% coberto')).toBeOnTheScreen();
  await fireEvent(stage(), 'touchMove', touchEvent({ x: 70, y: 10 }));
  await fireEvent(stage(), 'touchMove', touchEvent({ x: 70, y: 70 }));
  await fireEvent(stage(), 'touchMove', touchEvent({ x: 10, y: 70 }));
  expect(screen.getByText('Toque funcionando na tela inteira.')).toBeOnTheScreen();
  expect(nativePhone.vibrate).toHaveBeenCalledTimes(1);
  await advance(1300);
  expect(screen.queryByTestId('stage')).toBeNull();
});

test('counts the fingers and keeps the most', async () => {
  await open('Vários dedos');
  await fireEvent(screen.getByLabelText('Dedos na tela'), 'layout', layoutEvent(80, 80));
  await fireEvent(stage(), 'touchStart', touchEvent({ x: 10, y: 10 }, { x: 50, y: 50 }));
  expect(screen.getByText('2 agora, máximo 2')).toBeOnTheScreen();
  await fireEvent(stage(), 'touchEnd', touchEvent({ x: 10, y: 10 }, { x: 50, y: 50 }));
  expect(screen.getByText('0 agora, máximo 2')).toBeOnTheScreen();
});

test('the finger sets the brightness', async () => {
  await open('Brilho');
  await fireEvent(stage(), 'touchStart', touchEvent({ x: 10, y: 60 }));
  expect(screen.getByText('Brilho 25%')).toBeOnTheScreen();
  expect(nativePhone.brightness).toHaveBeenLastCalledWith(0.25);
  await fireEvent(stage(), 'touchEnd', touchEvent({ x: 10, y: 60 }));
  expect(screen.getByText('Brilho 25%')).toBeOnTheScreen();
});

test('smoothness counts the frames while the bars move', async () => {
  await open('Fluidez');
  await advance(1500);
  expect(screen.getByText(/quadros por segundo, 0 atrasados/)).toBeOnTheScreen();
});

test('a late frame is told', () => {
  const meter = new FrameMeter();
  expect(meter.summary()).toBeNull();
  Array.from({ length: 41 }, (_, frame) => meter.tick(frame * 10 + (frame > 20 ? 30 : 0)));
  expect(meter.summary()).toBe('93 quadros por segundo, 1 atrasado nos últimos 40');
});

test('the still pictures', () => {
  const { pen, texts } = createRecordingPen();
  drawShades(pen, { width: 300, height: 700 }, 'dark');
  drawShades(pen, { width: 300, height: 700 }, 'light');
  expect(texts).toEqual(expect.arrayContaining(['1', '15', '254', '240']));
  drawSharpness(pen, { width: 100, height: 100 }, 2.6);
  expect(texts.at(-1)).toMatch(/^Texto de 16/);
});
