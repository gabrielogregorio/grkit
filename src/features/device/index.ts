import type { Feature } from '../feature';
import { DeviceScreen } from './device-screen';

export const deviceFeature: Feature = {
  id: 'device',
  title: 'Aparelho e bateria',
  icon: 'device',
  group: 'Testar o celular',
  Screen: DeviceScreen,
};
