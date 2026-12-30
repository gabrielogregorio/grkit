import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import ToolRoute from '@/app/[tool]';
import RootLayout from '@/app/_layout';
import Home from '@/app/index';
import { themeSetting } from '@/shared/theme/theme-setting';

const ROUTES = { _layout: RootLayout, index: Home, '[tool]': ToolRoute };

beforeEach(() => themeSetting.reset());

test('a card opens its tool', async () => {
  await renderRouter(ROUTES);
  await fireEvent.press(screen.getByRole('button', { name: 'Conversor' }));
  expect(screen).toHavePathname('/converter');
  expect(screen.getByLabelText('Valor')).toBeOnTheScreen();
});

test('an unknown tool goes back home', async () => {
  await renderRouter(ROUTES, { initialUrl: '/unknown' });
  expect(screen).toHavePathname('/');
});

test('the theme button goes through the three themes', async () => {
  await renderRouter(ROUTES);
  await fireEvent.press(screen.getByLabelText('Trocar tema. Agora: Tema do sistema'));
  await fireEvent.press(screen.getByLabelText('Trocar tema. Agora: Tema claro'));
  expect(themeSetting.read()).toBe('dark');
});
