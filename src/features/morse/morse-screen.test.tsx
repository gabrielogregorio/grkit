import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { advance } from '@test/advance';
import { CAMERA_READY } from '@test/fake-camera';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { answerPermissions } from '@test/permissions';
import { isOn, marksOf } from '@test/signals';
import { MIC_RATE } from '@/shared/sound/microphone';
import { toast } from '@/shared/ui/toast';
import { MorseScreen } from './morse-screen';
import { morseCameraSetting, morseLogSetting, morseSetting, rememberMessage } from './settings';

const GYROSCOPE = 4;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  [morseSetting, morseLogSetting, morseCameraSetting].forEach((setting) => setting.reset());
  answerPermissions(true);
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.at(-1)?.onPress?.();
  });
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
});

test('sends by every channel at once, letter by letter, and turns everything off at the end', async () => {
  morseSetting.write({ ...morseSetting.read(), screen: true, sound: true, vibration: true });
  await render(<MorseScreen />);
  await fireEvent.changeText(screen.getByLabelText('Texto para enviar'), 'e t€');
  expect(screen.getByText(/Leva 4 s. Sem código Morse: €/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));
  await advance(10);
  expect(nativePhone.torch).toHaveBeenLastCalledWith(true);
  expect(nativePhone.vibrate).toHaveBeenLastCalledWith(200, 255);
  expect(nativePhone.playTone).toHaveBeenLastCalledWith(650, 650, 200, 'both', false);
  expect(screen.getAllByText('E')).toHaveLength(2);
  await advance(1700);
  expect(screen.getAllByText('T')).toHaveLength(2);
  await advance(3000);
  expect(nativePhone.torch).toHaveBeenLastCalledWith(false);
  expect(nativePhone.vibrate).toHaveBeenLastCalledWith(0, 0);
  expect(screen.getAllByText('T')).toHaveLength(1);
});

test('explains why nothing was sent, repeats, and signals by hand', async () => {
  await render(<MorseScreen />);
  const send = () => fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));
  await fireEvent.press(screen.getByLabelText('Flash'));
  await send();
  expect(toast).toHaveBeenLastCalledWith('Escolha por onde enviar.');
  await fireEvent.press(screen.getByLabelText('Flash'));
  nativePhone.torch.mockReturnValueOnce(false);
  await send();
  expect(toast).toHaveBeenLastCalledWith(expect.stringContaining('O flash não respondeu'));
  await fireEvent.changeText(screen.getByLabelText('Texto para enviar'), '');
  await send();
  expect(toast).toHaveBeenLastCalledWith('Escreva algo para enviar.');
  await fireEvent.changeText(screen.getByLabelText('Texto para enviar'), 'E');
  await fireEvent.press(screen.getByLabelText('Repetir'));
  await send();
  await advance(10000);
  await fireEvent.press(screen.getByText('Parar'));
  expect(screen.getByRole('button', { name: 'Enviar' })).toBeOnTheScreen();
  const key = screen.getByText('Segure para sinalizar na mão');
  await fireEvent(key, 'pressIn');
  expect(nativePhone.torch).toHaveBeenLastCalledWith(true);
  await fireEvent(key, 'pressOut');
  expect(nativePhone.torch).toHaveBeenLastCalledWith(false);
});

test('reads a lamp from the camera and marks it', async () => {
  await render(<MorseScreen />);
  await fireEvent.press(screen.getByText('Câmera'));
  await advance(10);
  expect(screen.getByLabelText('Abrindo a câmera')).toBeOnTheScreen();
  const camera = screen.getByTestId('camera');
  await fireEvent(camera, 'ready', CAMERA_READY);
  const { marks, end } = marksOf('SOS', 1500, 200);
  for (let time = 0; time < end + 4000; time += 40) {
    const cells = new Array<number>(24 * 32).fill(40);
    cells[250] = isOn(marks, time) ? 230 : 40;
    await fireEvent(camera, 'light', {
      nativeEvent: { time, cells: cells.map((value) => String.fromCharCode(value + 32)).join('') },
    });
    if (time % 200 === 0) {
      await advance(200);
    }
  }
  const mark = screen.getByTestId('lamp-mark');
  expect(mark).toBeOnTheScreen();
  await advance(3000);
  expect(morseLogSetting.read()[0]?.text).toBe('SOS');
  await fireEvent.press(screen.getByText('Lente: Principal'));
  expect(morseCameraSetting.read()).toBe('2');
  await fireEvent(camera, 'failed', { nativeEvent: { message: 'em uso' } });
  expect(screen.getByText('A câmera não abriu. em uso')).toBeOnTheScreen();
});

test('listens to beeps and feels a motor', async () => {
  await render(<MorseScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: 'Som' }));
  await advance(10);
  expect(screen.getByText('Escutando. Aproxime do som.')).toBeOnTheScreen();
  for (let block = 1; block < 10; block += 1) {
    fakePhone.hear(
      block,
      Float64Array.from(
        { length: 2048 },
        (_, index) => (block > 3 ? 0.3 : 0.0001) * Math.sin((2 * Math.PI * 1000 * index) / MIC_RATE),
      ),
    );
    await advance(46);
  }
  await advance(200);
  expect(screen.getByText(/^Recebendo.*tom de/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Só o tom do GRKit (650 Hz)'));
  expect(morseSetting.read().onlyTone).toBe(true);
  await fireEvent.press(screen.getByRole('radio', { name: 'Vibração' }));
  expect(screen.getByText(/Encoste no celular/)).toBeOnTheScreen();
  for (let index = 0; index < 400; index += 1) {
    const shake = index > 200 ? 0.02 * Math.sin(index * 3) : 0.0001 * (index % 2);
    fakePhone.read(GYROSCOPE, [shake, shake, 0], index / 400);
  }
  await advance(200);
  expect(screen.getByText(/pela vibração/)).toBeOnTheScreen();
});

test('without the sensor or the camera it says so', async () => {
  answerPermissions(false);
  fakePhone.setSensors([]);
  const { reloadSensors } = jest.requireActual<{ reloadSensors: () => void }>('@/shared/phone/sensor-stream');
  reloadSensors();
  await render(<MorseScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: 'Vibração' }));
  expect(screen.getByText(/não tem sensor/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Câmera'));
  await advance(10);
  expect(screen.getByText('Sem permissão de câmera.')).toBeOnTheScreen();
  fakePhone.reset();
  reloadSensors();
});

test('keeps, copies and clears the messages', async () => {
  rememberMessage({ text: 'ALO', unit: 120 });
  await render(<MorseScreen />);
  await fireEvent.press(screen.getByText('ALO'));
  expect(nativePhone.copy).toHaveBeenLastCalledWith('ALO');
  await fireEvent.press(screen.getByText('Mensagens'));
  await fireEvent.press(screen.getByText('Copiar tudo'));
  expect(nativePhone.copy).toHaveBeenLastCalledWith(expect.stringMatching(/ {2}ALO$/));
  await fireEvent.press(screen.getByText('Apagar tudo'));
  expect(morseLogSetting.read()).toEqual([]);
  await fireEvent.press(screen.getByText('Mensagens'));
  expect(screen.getByText('Nenhuma ainda.')).toBeOnTheScreen();
});
