import type { Feature } from '../feature';
import { SpeedScreen } from './speed-screen';

export const speedFeature: Feature = {
  id: 'speed',
  title: 'Velocímetro',
  icon: 'speed',
  group: 'Movimento',
  Screen: SpeedScreen,
};
