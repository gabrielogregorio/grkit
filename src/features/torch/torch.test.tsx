import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { advance } from '@test/advance';
import { nativePhone } from '@test/fake-phone';
import { toast } from '@/shared/ui/toast';
import { sosChannelsSetting } from './settings';
import { TorchScreen } from './torch-screen';

const power = () => screen.getByLabelText('Lanterna');

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  sosChannelsSetting.reset();
});
afterEach(() => jest.useRealTimers());

test('turns on and off, and off when the screen closes', async () => {
  const { unmount } = await render(<TorchScreen />);
  await fireEvent.press(power());
  expect(nativePhone.torch).toHaveBeenLastCalledWith(true);
  expect(power()).toBeChecked();
  await fireEvent.press(power());
  expect(nativePhone.torch).toHaveBeenLastCalledWith(false);
  await fireEvent.press(power());
  await unmount();
  expect(nativePhone.torch).toHaveBeenLastCalledWith(false);
});

test('says when the flash does not answer', async () => {
  await render(<TorchScreen />);
  nativePhone.torch.mockReturnValue(false);
  await fireEvent.press(power());
  expect(power()).not.toBeChecked();
  expect(toast).toHaveBeenCalled();
  nativePhone.torch.mockReturnValue(true);
});

test('blinks at the chosen pace and changes mode without going out', async () => {
  await render(<TorchScreen />);
  await fireEvent.press(power());
  await fireEvent.press(screen.getByText('Piscar'));
  nativePhone.torch.mockClear();
  await advance(1010);
  expect(nativePhone.torch.mock.calls).toHaveLength(8);
  await fireEvent(screen.getByLabelText('Velocidade'), 'accessibilityAction', {
    nativeEvent: { actionName: 'increment' },
  });
  expect(screen.getByText('5 piscadas por segundo')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Contínua'));
  expect(nativePhone.torch).toHaveBeenLastCalledWith(true);
});

test('sends SOS by the chosen channels, also with the screen, and stops when the app leaves', async () => {
  const states = jest.spyOn(AppState, 'addEventListener');
  await render(<TorchScreen />);
  await fireEvent.press(screen.getByText('SOS'));
  await fireEvent.press(screen.getByLabelText('Tela'));
  expect(sosChannelsSetting.read()).toMatchObject({ lamp: true, screen: true });
  await fireEvent.press(power());
  await advance(100);
  expect(screen.getByText('S')).toBeOnTheScreen();
  expect(nativePhone.brightness).toHaveBeenLastCalledWith(1);
  await fireEvent.press(screen.getByText('Parar'));
  expect(power()).not.toBeChecked();
  await fireEvent.press(power());
  states.mock.calls.forEach(([, change]) => change('background'));
  await advance(10);
  expect(power()).not.toBeChecked();
});

test('uses the screen as a light', async () => {
  await render(<TorchScreen />);
  await fireEvent.press(screen.getByText('Vermelha'));
  expect(nativePhone.brightness).toHaveBeenLastCalledWith(1);
  await fireEvent.press(screen.getByText('Sair'));
  expect(nativePhone.brightness).toHaveBeenLastCalledWith(-1);
});
