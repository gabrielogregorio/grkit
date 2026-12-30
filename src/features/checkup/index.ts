import type { Feature } from '../feature';
import { CheckupScreen } from './checkup-screen';

export const checkupFeature: Feature = {
  id: 'checkup',
  title: 'Check-up do celular',
  icon: 'checkup',
  group: 'Testar o celular',
  Screen: CheckupScreen,
};
