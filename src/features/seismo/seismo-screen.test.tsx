import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { advance } from '@test/advance';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { createRecordingPen } from '@test/recording-pen';
import { toast } from '@/shared/ui/toast';
import { drawDrum } from './draw-drum';
import { drawNeedle } from './draw-needle';
import { drawRecord } from './draw-record';
import { Drum } from './drum';
import { quakeStore } from './quake-store';
import { SeismoScreen } from './seismo-screen';
import { quakesSetting, seismoSetting } from './settings';

const ACCELEROMETER = 1;
const QUAKE = { id: Date.UTC(2026, 0, 2), duration: 4, peak: 1, frequency: 3, simulated: false };
const SAMPLES = Array.from({ length: 200 }, (_, index) => ({
  time: index / 50,
  value: [Math.sin(index), 0, Math.cos(index)] as const,
}));
let seconds = 0;

async function still(forSeconds: number): Promise<void> {
  for (let left = forSeconds; left > 0; left -= 1) {
    for (let reading = 0; reading < 100; reading += 1) {
      seconds += 0.01;
      fakePhone.read(ACCELEROMETER, [0, 0, 9.8 + (reading % 2) * 0.002], seconds);
    }
    await advance(1000);
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  seismoSetting.reset();
  quakesSetting.reset();
  seconds = 0;
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.at(-1)?.onPress?.();
  });
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('simulates a quake, warns, keeps the record and exports it', async () => {
  seismoSetting.write({ ...seismoSetting.read(), alarm: true });
  await render(<SeismoScreen />);
  expect(screen.getByText(/Preparando/)).toBeOnTheScreen();
  await still(7);
  expect(screen.getByText('Calmo')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Simular'));
  await fireEvent.press(screen.getByText('Forte, derruba coisas'));
  await still(10);
  expect(screen.getByText(/SIMULAÇÃO: tremor/)).toBeOnTheScreen();
  expect(nativePhone.playTone).toHaveBeenCalled();
  await still(30);
  expect(screen.getByText(/Último tremor salvo/)).toBeOnTheScreen();
  expect(quakesSetting.read()).toMatchObject([{ simulated: true }]);
  await fireEvent.press(screen.getByText('Histórico'));
  await fireEvent.press(screen.getByText(/^Simulação, /));
  await fireEvent.press(screen.getByText('Baixar imagem'));
  await advance(1);
  expect(nativePhone.savePicture).toHaveBeenCalledWith(expect.stringMatching(/^grkit-sismografo-.*png$/), 'png');
  await fireEvent.press(screen.getByText('Baixar CSV'));
  expect(nativePhone.saveText).toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Apagar'));
  expect(quakesSetting.read()).toEqual([]);
});

test('changes the options and downloads the last minutes', async () => {
  await render(<SeismoScreen />);
  await fireEvent.press(screen.getByText('Tambor'));
  await fireEvent.press(screen.getByText('Ajustes'));
  await fireEvent.press(screen.getByText('Baixar últimos 10 minutos (CSV)'));
  expect(toast).toHaveBeenLastCalledWith('Ainda sem leitura.');
  await fireEvent.press(screen.getByText('Alta'));
  await fireEvent.press(screen.getByText('X, lados'));
  await fireEvent.press(screen.getByText('Apitar quando começar um tremor'));
  await fireEvent.press(screen.getByText('Zerar pico'));
  expect(seismoSetting.read()).toEqual({ view: 'drum', axis: 'x', sensitivity: 'high', alarm: true });
  await still(6);
  await fireEvent.press(screen.getByText('Baixar últimos 10 minutos (CSV)'));
  expect(nativePhone.saveText).toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Pronto'));
});

test('clears the history and never keeps too many', async () => {
  for (let id = 1; id <= 62; id += 1) {
    quakeStore.keep({ ...QUAKE, id }, SAMPLES);
  }
  expect(quakesSetting.read()).toHaveLength(60);
  expect(quakeStore.samples(1)).toEqual([]);
  expect(quakeStore.samples(62)).toHaveLength(200);
  await render(<SeismoScreen />);
  await fireEvent.press(screen.getByText('Histórico'));
  await fireEvent.press(screen.getByText('Apagar todos'));
  expect(quakesSetting.read()).toEqual([]);
  await fireEvent.press(screen.getByText('Histórico'));
  expect(screen.getByText(/Nenhum tremor ainda/)).toBeOnTheScreen();
});

test('drawings', () => {
  const { pen, texts } = createRecordingPen();
  const drum = new Drum();
  SAMPLES.forEach((sample) => drum.add(sample, 2, 58));
  drum.add({ time: 30, value: [0, 0, 1] }, 2, 58);
  expect(drum.rows).toHaveLength(2);
  const size = { width: 400, height: 300 };
  drawDrum(pen, size, drum.rows, 0.1);
  drawNeedle(pen, size, { samples: SAMPLES, axis: 2, span: 1, seconds: 15 });
  drawRecord(pen, size, QUAKE, SAMPLES);
  drawRecord(pen, { width: 1600, height: 900 }, { ...QUAKE, simulated: true }, SAMPLES);
  expect(texts).toEqual(
    expect.arrayContaining(['± 1,0 m/s²', '15 s', 'Z', 'Z, cima e baixo', 'GRKit sismógrafo, SIMULAÇÃO']),
  );
});
