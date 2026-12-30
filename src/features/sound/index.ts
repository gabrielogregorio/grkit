import type { Feature } from '../feature';
import { SoundScreen } from './sound-screen';

export const soundFeature: Feature = {
  id: 'sound',
  title: 'Som e afinador',
  icon: 'sound',
  group: 'Medir',
  Screen: SoundScreen,
};
