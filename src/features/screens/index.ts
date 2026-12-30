import type { Feature } from '../feature';
import { ScreensScreen } from './screens-screen';

export const screensFeature: Feature = {
  id: 'screens',
  title: 'Testes de tela',
  icon: 'screen',
  group: 'Testar o celular',
  Screen: ScreensScreen,
};
