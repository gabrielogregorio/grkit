import { fireEvent, render, screen } from '@testing-library/react-native';
import { Share } from 'react-native';
import { stopwatchSetting } from './settings';
import { StopwatchScreen } from './stopwatch-screen';

const clock = jest.spyOn(Date, 'now');
const press = (label: string, now: number) => {
  clock.mockReturnValue(now);

  return fireEvent.press(screen.getByText(label));
};

beforeEach(() => stopwatchSetting.reset());
afterAll(() => clock.mockRestore());

test('starts, marks laps, stops, exports and resets', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  await render(<StopwatchScreen />);
  await press('Iniciar', 1000);
  await press('Volta', 3000);
  await press('Volta', 6000);
  await press('Parar', 7000);
  expect(screen.getByText('00:06,00')).toBeOnTheScreen();
  expect(screen.getByText('volta 3: 00:01,00')).toBeOnTheScreen();
  expect(screen.getByText('00:03,00 pior')).toBeOnTheScreen();
  await press('Exportar', 7000);
  expect(share).toHaveBeenCalledWith({ message: 'volta,tempo_s,acumulado_s\n1,2.00,2.00\n2,3.00,5.00' });
  await press('Zerar', 8000);
  expect(screen.getByText('00:00,00')).toBeOnTheScreen();
});
