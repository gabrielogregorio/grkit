import { fireEvent, render, screen } from '@testing-library/react-native';
import { ConverterScreen } from './converter-screen';
import { converterSetting } from './settings';

beforeEach(() => converterSetting.reset());

test('typing an amount updates every unit', async () => {
  await render(<ConverterScreen />);
  await fireEvent.changeText(screen.getByLabelText('Valor'), '250');
  expect(screen.getByText('2,5')).toBeOnTheScreen();
});

test('choosing another group starts from its first unit', async () => {
  await render(<ConverterScreen />);
  await fireEvent.press(screen.getByLabelText('Grandeza: Comprimento'));
  await fireEvent.press(screen.getByText('Temperatura'));
  expect(converterSetting.read()).toEqual({ group: 'Temperatura', from: '°C', amount: '1' });
  expect(screen.getByText('33,8')).toBeOnTheScreen();
});
