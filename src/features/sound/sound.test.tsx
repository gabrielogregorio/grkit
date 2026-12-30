import { fireEvent, render, screen } from '@testing-library/react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { near } from '@test/near';
import { answerPermissions } from '@test/permissions';
import { createRecordingPen } from '@test/recording-pen';
import { aWeightPower, relativeLevel } from '@/shared/sound/relative-level';
import { powerSpectrum } from '@/shared/math/power-spectrum';
import { BLOCK_SAMPLES, MIC_RATE } from '@/shared/sound/microphone';
import { DARK } from '@/shared/theme/palette';
import { toast } from '@/shared/ui/toast';
import { detectPitch } from './detect-pitch';
import { drawSpectrum } from './draw-spectrum';
import { drawTuner } from './draw-tuner';
import { nearestNote } from './nearest-note';
import { placeName } from './place-name';
import { correctionSetting, modeSetting, tuningSetting } from './settings';
import { SoundScreen } from './sound-screen';

const tone = (frequency: number, volume = 0.5): Float64Array =>
  Float64Array.from({ length: BLOCK_SAMPLES }, (_, i) => volume * Math.sin((2 * Math.PI * frequency * i) / MIC_RATE));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  [modeSetting, correctionSetting, tuningSetting].forEach((setting) => setting.reset());
  answerPermissions(true);
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('the spectrum keeps the power and finds the frequency', () => {
  const bins = powerSpectrum(tone(1000));
  near(10 * Math.log10(bins.reduce((sum, power) => sum + power, 0)), 10 * Math.log10(0.125), 0.1);
  near(relativeLevel(bins, MIC_RATE), 10 * Math.log10(0.125), 0.15);
  near((bins.indexOf(Math.max(...bins)) * MIC_RATE) / BLOCK_SAMPLES, 1000, 22);
});

test('A-weighting matches the standard table', () => {
  near(10 * Math.log10(aWeightPower(100)), -19.1, 0.2);
  near(10 * Math.log10(aWeightPower(1000)), 0, 0.05);
  near(10 * Math.log10(aWeightPower(10000)), -2.5, 0.2);
});

test('the tuner reads harmonic tones within 3 cents and ignores noise', () => {
  for (const frequency of [82.41, 110, 261.63, 440, 523.25, 1046.5, 2093]) {
    const samples = Float64Array.from({ length: BLOCK_SAMPLES }, (_, i) => {
      const phase = (2 * Math.PI * frequency * i) / MIC_RATE;

      return Math.sin(phase) + 0.6 * Math.sin(2 * phase + 1) + 0.3 * Math.sin(3 * phase + 2);
    });
    near(1200 * Math.log2((detectPitch(samples, MIC_RATE) ?? 1) / frequency), 0, 3);
  }
  let seed = 7;
  const noise = Float64Array.from({ length: BLOCK_SAMPLES }, () => {
    seed = (seed * 16807) % 2147483647;

    return seed / 1073741824 - 1;
  });
  expect(detectPitch(noise, MIC_RATE)).toBeNull();
  expect(detectPitch(new Float64Array(BLOCK_SAMPLES), MIC_RATE)).toBeNull();
  expect(nearestNote(261.63, 440)).toMatchObject({ letter: 'C', name: 'Dó', octave: 4 });
});

test('shows the level, the peak and the correction', async () => {
  await render(<SoundScreen />);
  await advance(10);
  fakePhone.hear(1, tone(1000));
  await advance(100);
  expect(screen.getAllByText('121 dBA')).toHaveLength(3);
  await fireEvent.press(screen.getByText('Corrigir'));
  await fireEvent.press(screen.getByText('− 1'));
  await fireEvent.press(screen.getByText('− 1'));
  await fireEvent.press(screen.getByText('+ 1'));
  expect(correctionSetting.read()).toBe(-1);
  await fireEvent.press(screen.getByText('Zerar correção'));
  await fireEvent.press(screen.getByText('Pronto'));
  await fireEvent.press(screen.getByText('Zerar pico e média'));
  await advance(100);
  expect(screen.getByText('Esperando o microfone')).toBeOnTheScreen();
});

test('tunes, keeps the last note for a moment and then lets it go', async () => {
  modeSetting.write('tuner');
  const { unmount } = await render(<SoundScreen />);
  await advance(10);
  fakePhone.hear(1, tone(440));
  await advance(100);
  expect(screen.getByLabelText('Lá 4')).toBeOnTheScreen();
  fakePhone.hear(2, new Float64Array(BLOCK_SAMPLES));
  await advance(100);
  expect(screen.getByLabelText('Lá 4')).toBeOnTheScreen();
  for (let block = 3; block < 20; block += 1) {
    fakePhone.hear(block, new Float64Array(BLOCK_SAMPLES));
    await advance(40);
  }
  expect(screen.getByLabelText('Toque uma nota')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Lá 432'));
  expect(tuningSetting.read()).toBe('432');
  await unmount();
  expect(nativePhone.micStop).toHaveBeenCalled();
});

test('says why there is no sound', async () => {
  nativePhone.micStart.mockReturnValueOnce('');
  await render(<SoundScreen />);
  await advance(10);
  expect(toast).toHaveBeenLastCalledWith('O microfone está ocupado por outro app.');
  answerPermissions(false);
  await fireEvent.press(screen.getByText('Afinador'));
  await advance(10);
  expect(toast).toHaveBeenLastCalledWith('Sem o microfone esta ferramenta não funciona.');
});

test('places and drawings', () => {
  expect([20, 55, 200].map(placeName)).toEqual(['Quarto silencioso', 'Conversa', 'Prejudica a audição em minutos']);
  const { pen, texts, colors } = createRecordingPen();
  const size = { width: 300, height: 170 };
  drawSpectrum(pen, size, null, DARK);
  drawSpectrum(pen, size, powerSpectrum(tone(1000)), DARK);
  expect(texts).toContain('1 kHz');
  drawTuner(pen, size, null, 0, DARK);
  drawTuner(pen, size, { note: nearestNote(445, 440), frequency: 445 }, 20, DARK);
  drawTuner(pen, size, { note: nearestNote(440, 440), frequency: 440 }, 0, DARK);
  expect(texts).toEqual(expect.arrayContaining(['toque uma nota', '20 cents acima', 'A4   440,0 Hz', 'afinado']));
  expect(colors).toContain(DARK.ok);
});
