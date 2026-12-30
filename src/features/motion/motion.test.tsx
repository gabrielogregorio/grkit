import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { near } from '@test/near';
import { createRecordingPen } from '@test/recording-pen';
import { GRAVITY } from '@/shared/math/gravity';
import type { Axes } from '@/shared/math/types';
import { DARK } from '@/shared/theme/palette';
import { drawForce } from './draw-force';
import { drawVibration } from './draw-vibration';
import { MotionScreen } from './motion-screen';
import { VIBRATION_SAMPLES, analyseVibration, feelingOf } from './vibration';

const ACCELEROMETER = 1;
const LINEAR = 10;
const RATE = 200;
const shaken = (hertz: number, index: number): Axes => [0, 0, GRAVITY + Math.sin((2 * Math.PI * hertz * index) / RATE)];

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('finds the frequency and the strength of a machine', () => {
  const vibration = analyseVibration(
    Array.from({ length: VIBRATION_SAMPLES }, (_, index) => shaken(25, index)),
    RATE,
  );
  near(vibration.frequency, 25, 0.3);
  near(vibration.rms, Math.SQRT1_2, 0.02);
  expect([0.01, 0.1, 1, 5].map(feelingOf)).toEqual(['Parado', 'Leve', 'Bem perceptível', 'Forte']);
});

test('shows the axes, records and exports', async () => {
  await render(<MotionScreen />);
  await fireEvent.press(screen.getByText('Gravar CSV'));
  for (let index = 0; index <= RATE; index += 1) {
    fakePhone.read(ACCELEROMETER, [1, 2, 2 * GRAVITY], index / RATE);
  }
  await advance(100);
  expect(screen.getAllByText('2,01 g')).toHaveLength(2);
  expect(screen.getByText('201 por s')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Parar e exportar'));
  expect(nativePhone.saveText).toHaveBeenCalledWith(
    expect.stringMatching(/^grkit-acelerometro-/),
    'text/csv',
    expect.stringContaining('time_s,x_ms2,y_ms2,z_ms2\n0.0000,1,2,'),
  );
  await fireEvent.press(screen.getByText('Zerar pico'));
  await advance(100);
  expect(screen.getByText('0,00 g')).toBeOnTheScreen();
});

test('shows the push without gravity', async () => {
  await render(<MotionScreen />);
  await fireEvent.press(screen.getByText('Força G'));
  fakePhone.read(LINEAR, [GRAVITY / 2, 0, 0], 1);
  await advance(100);
  expect(screen.getAllByText('0,50 g')).toHaveLength(2);
  await fireEvent.press(screen.getByText('Zerar'));
  await advance(100);
  expect(screen.getAllByText('0,50 g')).toHaveLength(1);
});

test('measures the vibration and leads to the seismograph', async () => {
  const push = jest.spyOn(router, 'push').mockImplementation();
  await render(<MotionScreen />);
  await fireEvent.press(screen.getByText('Vibração'));
  for (let index = 0; index < VIBRATION_SAMPLES * 2; index += 1) {
    fakePhone.read(ACCELEROMETER, shaken(25, index), index / RATE);
  }
  await advance(100);
  expect(screen.getByText('Bem perceptível')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Abrir sismógrafo'));
  expect(push).toHaveBeenCalledWith('/seismo');
});

test('draws the rings and waits for the first measure', () => {
  const { pen, texts } = createRecordingPen();
  const size = { width: 300, height: 300 };
  drawForce(pen, size, { force: { x: 2, y: 0 }, trail: [] }, DARK);
  drawVibration(pen, size, null, DARK);
  drawVibration(pen, size, { bins: [0, 1, 2, 1], width: 10, frequency: 20, rms: 1 }, DARK);
  expect(texts).toEqual(['0,25 g', '0,50 g', '0,75 g', 'Medindo por alguns segundos', '10 Hz', '20 Hz', '30 Hz']);
});
