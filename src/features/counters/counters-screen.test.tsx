import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Alert } from 'react-native';
import { CountersScreen } from './counters-screen';
import { countersSetting } from './settings';

beforeEach(() => countersSetting.reset());

test('counts, reaches the goal and warns with another vibration', async () => {
  await render(<CountersScreen />);
  await fireEvent.press(screen.getByLabelText('Editar Contador'));
  await fireEvent.changeText(screen.getByLabelText('Meta (0 = sem meta)'), '1');
  await fireEvent.press(screen.getByText('Salvar'));
  await fireEvent.press(screen.getByLabelText('Somar em Contador'));
  expect(screen.getByText('meta 1, 100%')).toBeOnTheScreen();
  expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText('Diminuir Contador'));
  expect(countersSetting.read()[0]?.value).toBe(0);
});

test('creates and deletes, asking first', async () => {
  const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await render(<CountersScreen />);
  await fireEvent.press(screen.getByText('Novo contador'));
  await fireEvent.changeText(screen.getByLabelText('Nome'), 'Voltas');
  await fireEvent.press(screen.getByText('Salvar'));
  expect(countersSetting.read()).toHaveLength(2);
  await fireEvent.press(screen.getByLabelText('Editar Voltas'));
  await fireEvent.press(screen.getByText('Apagar'));
  expect(countersSetting.read()).toHaveLength(2);
  const confirm = ask.mock.calls[0]?.[2]?.find(({ text }) => text === 'Apagar');
  await act(() => {
    confirm?.onPress?.();
  });
  expect(countersSetting.read().map(({ name }) => name)).toEqual(['Contador']);
});
