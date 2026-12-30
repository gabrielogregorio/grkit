import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { advance } from '@test/advance';
import { CAMERA_READY } from '@test/fake-camera';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { answerPermissions } from '@test/permissions';
import { layoutEvent, touchEvent } from '@test/touch';
import { reloadSensors } from '@/shared/phone/sensor-stream';
import { BLOCK_SAMPLES } from '@/shared/sound/microphone';
import { toast } from '@/shared/ui/toast';
import { CheckupScreen } from './checkup-screen';
import { CHECKS } from './checks';
import { checkupSetting } from './settings';

async function start(title: string): Promise<void> {
  await render(<CheckupScreen />);
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${title}`) }));
  await advance(10);
}
const resultOf = (id: string) => checkupSetting.read()[id];
const PASSED = { verdict: 'pass', detail: '' };

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  checkupSetting.reset();
  answerPermissions(true);
});
afterEach(() => {
  jest.useRealTimers();
  fakePhone.reset();
  reloadSensors();
});

test.each([
  ['Acelerômetro', 'accelerometer', 1, 9],
  ['Giroscópio', 'gyroscope', 4, 3],
  ['Magnetômetro', 'magnetometer', 2, 25],
])('%s passes when the three axes move', async (title, id, sensor, reach) => {
  await start(title);
  fakePhone.read(sensor, [0, 0, 0], 1);
  fakePhone.read(sensor, [reach, reach, 0], 1.1);
  await advance(150);
  expect(resultOf(id)).toBeUndefined();
  fakePhone.read(sensor, [0, 0, reach], 1.2);
  await advance(150);
  expect(resultOf(id)).toMatchObject({ verdict: 'pass' });
  expect(resultOf(id)?.detail).toMatch(/^variou/);
  await advance(1000);
  expect(screen.queryByText('Falhou, não reage')).toBeNull();
});

test('light and proximity', async () => {
  await start('Sensor de luz');
  fakePhone.read(5, [200], 1);
  fakePhone.read(5, [20], 2);
  await advance(150);
  expect(resultOf('light')?.detail).toBe('de 20 a 200 lux');
  await advance(1000);
  await fireEvent.press(screen.getByRole('button', { name: /^Proximidade/ }));
  fakePhone.read(8, [0], 1);
  await advance(150);
  expect(screen.getByText('perto')).toBeOnTheScreen();
  fakePhone.read(8, [100], 2);
  await advance(150);
  expect(resultOf('proximity')).toEqual(PASSED);
});

test('a sensor the phone does not have is told without opening the test', async () => {
  fakePhone.setSensors([1]);
  reloadSensors();
  await start('Giroscópio');
  expect(resultOf('gyroscope')?.verdict).toBe('absent');
  expect(screen.getByText('Não tem')).toBeOnTheScreen();
});

test('what does not react fails', async () => {
  await start('Acelerômetro');
  await fireEvent.press(screen.getByText('Falhou, não reage'));
  expect(resultOf('accelerometer')?.verdict).toBe('fail');
});

test('the person judges the sound, the vibration and the flash', async () => {
  await start('Alto-falantes');
  await fireEvent.press(screen.getByText('Esquerdo'));
  expect(nativePhone.playTone).toHaveBeenLastCalledWith(600, 600, 1200, 'left', false);
  await fireEvent.press(screen.getByText('Varredura'));
  expect(nativePhone.playTone).toHaveBeenLastCalledWith(50, 15000, 8000, 'both', false);
  await fireEvent.press(screen.getByText('Funcionou'));
  expect(nativePhone.stopTone).toHaveBeenCalled();
  expect(resultOf('speaker')).toEqual(PASSED);

  await fireEvent.press(screen.getByRole('button', { name: /^Alto-falante de ligação/ }));
  await fireEvent.press(screen.getByText('Tocar'));
  expect(nativePhone.playTone).toHaveBeenLastCalledWith(600, 600, 1200, 'both', true);
  await fireEvent.press(screen.getByText('Falhou'));
  expect(resultOf('earpiece')?.verdict).toBe('fail');

  await fireEvent.press(screen.getByRole('button', { name: /^Vibração/ }));
  for (const label of ['Fraca', 'Média', 'Forte']) {
    await fireEvent.press(screen.getByText(label));
  }
  expect(nativePhone.vibrate.mock.calls).toEqual([
    [500, 50],
    [500, 140],
    [500, 255],
  ]);
  await fireEvent.press(screen.getByText('Funcionou'));

  await fireEvent.press(screen.getByRole('button', { name: /^Flash/ }));
  await fireEvent.press(screen.getByText('Acender'));
  await fireEvent.press(screen.getByText('Apagar'));
  await fireEvent.press(screen.getByText('Funcionou'));
  expect(nativePhone.torch.mock.calls).toEqual([[true], [false], [false]]);
});

test('the microphone passes when the sound rises', async () => {
  await start('Microfone');
  const sine = (volume: number) => Array.from({ length: BLOCK_SAMPLES }, (_, index) => volume * Math.sin(index / 7));
  fakePhone.hear(1, sine(0.001));
  await advance(150);
  expect(resultOf('microphone')).toBeUndefined();
  fakePhone.hear(2, sine(0.5));
  await advance(150);
  expect(resultOf('microphone')?.detail).toMatch(/^variou 5\d dB$/);
  await advance(1000);
  expect(nativePhone.micStop).toHaveBeenCalled();
});

test('both volume buttons', async () => {
  await start('Botões de volume');
  await act(() => fakePhone.pressVolume(true));
  expect(screen.getByText('volume +')).toBeOnTheScreen();
  await act(() => fakePhone.pressVolume(false));
  expect(resultOf('volume')).toEqual(PASSED);
});

test('biometrics: only a match passes, and giving up says nothing', async () => {
  nativePhone.biometric.mockResolvedValueOnce('cancel').mockResolvedValueOnce('Nenhuma digital cadastrada');
  await start('Biometria');
  expect(resultOf('biometric')).toBeUndefined();
  expect(toast).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: /^Biometria/ }));
  await advance(10);
  expect(toast).toHaveBeenCalledWith('Nenhuma digital cadastrada');
  await fireEvent.press(screen.getByRole('button', { name: /^Biometria/ }));
  await advance(10);
  expect(resultOf('biometric')).toEqual(PASSED);
});

test('GPS and charger', async () => {
  await start('GPS');
  expect(screen.getByText('0 de 0 satélites')).toBeOnTheScreen();
  const fix = { latitude: 1, longitude: 1, accuracy: 4, time: 1, ageMs: 100 };
  fakePhone.answer({ gps: { permission: true, enabled: true, fix, satellitesUsed: 9, satellitesVisible: 20 } });
  await advance(600);
  expect(resultOf('gps')?.detail).toBe('± 4 m com 9 satélites');
  await advance(1000);
  await fireEvent.press(screen.getByRole('button', { name: /^Carregamento/ }));
  fakePhone.answer({ battery: { voltage: 4.1, plugged: 1, status: 2, current: 1500000 } });
  await advance(800);
  expect(resultOf('charging')?.detail).toBe('1.500 mA a 4,10 V');
});

test('cameras: goes to the front one after knowing its id', async () => {
  await start('Câmera da frente');
  await fireEvent(screen.getByTestId('camera'), 'ready', CAMERA_READY);
  expect(screen.getByTestId('camera')).toHaveProp('cameraId', '1');
  await fireEvent(screen.getByTestId('camera'), 'ready', {
    nativeEvent: { ...CAMERA_READY.nativeEvent, id: '1', front: true },
  });
  await fireEvent.press(screen.getByText('Funcionou'));
  expect(resultOf('cameraFront')).toEqual(PASSED);
  await fireEvent.press(screen.getByRole('button', { name: /^Câmera de trás/ }));
  await advance(10);
  await fireEvent(screen.getByTestId('camera'), 'ready', CAMERA_READY);
  await fireEvent.press(screen.getByText('Funcionou'));
  expect(resultOf('cameraBack')).toEqual(PASSED);
});

test('no front camera, and no permission', async () => {
  await start('Câmera da frente');
  await fireEvent(screen.getByTestId('camera'), 'ready', {
    nativeEvent: { ...CAMERA_READY.nativeEvent, cameras: [{ id: '0', front: false }] },
  });
  expect(resultOf('cameraFront')?.verdict).toBe('absent');
  answerPermissions(false);
  await fireEvent.press(screen.getByRole('button', { name: /^Câmera de trás/ }));
  await advance(10);
  await fireEvent.press(screen.getByText('Fechar'));
  expect(resultOf('cameraBack')).toBeUndefined();
});

test('goes through the list, tells the total, exports and starts over', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.at(-1)?.onPress?.();
  });
  await render(<CheckupScreen />);
  await fireEvent.press(screen.getByText('Fazer o próximo'));
  await fireEvent(screen.getByTestId('stage'), 'layout', layoutEvent(40, 40));
  await fireEvent(screen.getByTestId('stage'), 'touchStart', touchEvent({ x: 10, y: 10 }));
  await advance(1300);
  expect(screen.getByText('1 passaram, 0 falharam, 16 por fazer')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Exportar laudo'));
  expect(nativePhone.saveText).toHaveBeenCalledWith(
    expect.stringMatching(/^grkit-checkup-/),
    'text/plain',
    expect.stringMatching(/marca Modelo 1, Android 16[^]*Toque na tela inteira: Passou\nAcelerômetro: Não testado/),
  );
  await act(() =>
    checkupSetting.write(Object.fromEntries(CHECKS.map(({ id }) => [id, { verdict: 'fail', detail: 'x' } as const]))),
  );
  await fireEvent.press(screen.getByText('Fazer o próximo'));
  expect(toast).toHaveBeenLastCalledWith('Tudo testado. Toque em um item para repetir.');
  await fireEvent.press(screen.getByText('Recomeçar'));
  expect(checkupSetting.read()).toEqual({});
});
