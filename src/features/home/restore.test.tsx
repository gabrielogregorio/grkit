import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { fakePhone, nativePhone } from '@test/fake-phone';
import { quakesSetting } from '@/features/seismo/settings';
import { correctionSetting } from '@/features/sound/settings';
import { timersSetting } from '@/features/timer/settings';
import { themeSetting } from '@/shared/theme/theme-setting';
import { toast } from '@/shared/ui/toast';
import { RestoreSheet } from './restore-sheet';

const TRIP = {
  id: 'a',
  running: true,
  distance: 1,
  elapsedMs: 1,
  movingMs: 1,
  maxSpeed: 1,
  averageSpeed: 1,
  ascent: 0,
  descent: 0,
};
const onClose = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  themeSetting.write('dark');
  correctionSetting.write(4);
  quakesSetting.write([{ id: 1, duration: 1, peak: 1, frequency: 1, simulated: false }]);
  timersSetting.write([{ id: 7, label: '', duration: 1000, endsAt: 0, remaining: null }]);
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.at(-1)?.onPress?.();
  });
});
afterEach(() => fakePhone.reset());

test('restores the options and keeps the rest', async () => {
  await render(<RestoreSheet onClose={onClose} />);
  await fireEvent.press(screen.getByText('Só os ajustes'));
  expect(themeSetting.read()).toBe('auto');
  expect(correctionSetting.read()).toBe(4);
  expect(quakesSetting.read()).toHaveLength(1);
  expect(nativePhone.nightEnable).toHaveBeenCalledWith(false);
  expect(toast).toHaveBeenCalledWith('Restaurado.');
  expect(onClose).toHaveBeenCalled();
});

test('restores only the calibrations', async () => {
  await render(<RestoreSheet onClose={onClose} />);
  await fireEvent.press(screen.getByText('Só as calibrações'));
  expect(themeSetting.read()).toBe('dark');
  expect(correctionSetting.read()).toBe(0);
});

test('erases everything, also what the phone keeps', async () => {
  fakePhone.answer({ gps: { permission: true, enabled: true, trip: TRIP }, trips: [TRIP] });
  await render(<RestoreSheet onClose={onClose} />);
  await fireEvent.press(screen.getByText('Tudo, como recém-instalado'));
  expect(quakesSetting.read()).toEqual([]);
  expect(timersSetting.read()).toEqual([]);
  expect(nativePhone.tripStop).toHaveBeenCalled();
  expect(nativePhone.tripDelete).toHaveBeenCalledWith('a');
  expect(nativePhone.timerCancel).toHaveBeenCalledWith(7);
});
