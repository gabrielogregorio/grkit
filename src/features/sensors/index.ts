import type { Feature } from '../feature';
import { SensorsScreen } from './sensors-screen';

export const sensorsFeature: Feature = {
  id: 'sensors',
  title: 'Todos os sensores',
  icon: 'sensors',
  group: 'Testar o celular',
  Screen: SensorsScreen,
};
