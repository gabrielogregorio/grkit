import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Linking, Share } from 'react-native';
import { advance } from '@test/advance';
import { CAMERA_READY } from '@test/fake-camera';
import { nativePhone } from '@test/fake-phone';
import { answerPermissions } from '@test/permissions';
import { toast } from '@/shared/ui/toast';
import { CodeGate } from './code-gate';
import { codesCsv } from './codes-csv';
import { ScannerScreen } from './scanner-screen';
import { codesSetting, rememberCode, scannerCameraSetting, severalSetting } from './settings';

const show = (text: string, format = 'QR_CODE') =>
  fireEvent(screen.getByTestId('camera'), 'code', { nativeEvent: { text, format } });

async function open(): Promise<void> {
  await render(<ScannerScreen />);
  await advance(10);
  await fireEvent(screen.getByTestId('camera'), 'ready', CAMERA_READY);
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  [codesSetting, severalSetting, scannerCameraSetting].forEach((setting) => setting.reset());
  answerPermissions(true);
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.at(-1)?.onPress?.();
  });
});
afterEach(() => jest.useRealTimers());

test('shows a code once and opens, copies and shares it', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('none'));
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  await open();
  await show('https://exemplo.com/a');
  await show('https://outro.com');
  expect(codesSetting.read()).toHaveLength(1);
  await fireEvent.press(screen.getByText('Abrir link'));
  expect(openURL).toHaveBeenCalledWith('https://exemplo.com/a');
  await advance(1);
  expect(toast).toHaveBeenLastCalledWith('Nenhum app no celular abre isso.');
  await fireEvent.press(screen.getByText('Copiar'));
  expect(nativePhone.copy).toHaveBeenCalledWith('https://exemplo.com/a');
  await fireEvent.press(screen.getByText('Compartilhar'));
  expect(share).toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Ler outro'));
  await show('WIFI:T:WPA;S:Casa;P:abc;;');
  await fireEvent.press(screen.getByText('Abrir redes Wi-Fi'));
  expect(nativePhone.openSettings).toHaveBeenCalledWith('wifi');
});

test('reads several, with light, zoom and the other cameras', async () => {
  await open();
  await fireEvent.press(screen.getByText('Vários'));
  await show('um');
  await show('dois');
  expect(codesSetting.read().map(({ text }) => text)).toEqual(['dois', 'um']);
  await fireEvent.press(screen.getByText('Luz'));
  expect(nativePhone.torch).toHaveBeenLastCalledWith(true);
  await fireEvent(screen.getByLabelText('Zoom'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(screen.getByTestId('camera').props).toMatchObject({ zoom: 1.1 });
  await fireEvent.press(screen.getByText('Câmera: Principal'));
  expect(screen.getByTestId('camera').props).toMatchObject({ cameraId: '2', zoom: 1 });
});

test('reads from a picture and says when it cannot', async () => {
  answerPermissions(false);
  await render(<ScannerScreen />);
  await advance(10);
  expect(screen.getByText('Sem permissão de câmera.')).toBeOnTheScreen();
  const choose = async (answer: string | null): Promise<void> => {
    nativePhone.codesFromPicture.mockResolvedValueOnce(answer);
    await fireEvent.press(screen.getByText('Ler de imagem'));
    await advance(1);
  };
  await choose(null);
  expect(toast).not.toHaveBeenCalled();
  await choose('');
  expect(toast).toHaveBeenLastCalledWith('Não consegui abrir essa imagem.');
  await choose('[]');
  expect(toast).toHaveBeenLastCalledWith('Não achei código nessa imagem.');
  await choose('[{"text":"a","format":"QR_CODE"},{"text":"b","format":"QR_CODE"}]');
  expect(toast).toHaveBeenLastCalledWith('2 códigos achados, todos no histórico.');
  expect(screen.getByText('Compartilhar')).toBeOnTheScreen();
});

test('history opens, exports and clears', async () => {
  rememberCode({ text: '=1+1', format: 'QR_CODE' });
  await open();
  await fireEvent.press(screen.getByText('Histórico'));
  await fireEvent.press(screen.getByText('Salvar CSV'));
  expect(nativePhone.saveText).toHaveBeenCalled();
  expect(codesCsv(codesSetting.read())).toContain(';QR Code;"\'=1+1"');
  await fireEvent.press(screen.getByRole('button', { name: /^=1\+1.*QR Code/ }));
  await fireEvent.press(screen.getByText('Ler outro'));
  await fireEvent.press(screen.getByText('Histórico'));
  await fireEvent.press(screen.getByText('Apagar tudo'));
  expect(codesSetting.read()).toEqual([]);
  await fireEvent.press(screen.getByText('Histórico'));
  expect(screen.getByText('Nenhum código lido ainda.')).toBeOnTheScreen();
});

test('a format without a check digit needs two equal readings', () => {
  const gate = new CodeGate();
  const weak = { text: '1234', format: 'ITF' };
  expect(gate.accepts(weak, 0)).toBe(false);
  expect(gate.accepts(weak, 100)).toBe(true);
  expect(gate.accepts(weak, 200)).toBe(false);
  expect(gate.accepts(weak, 5000)).toBe(true);
});
