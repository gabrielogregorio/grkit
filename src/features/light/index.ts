import type { Feature } from '../feature';
import { LightScreen } from './light-screen';

export const lightFeature: Feature = {
  id: 'light',
  title: 'Luz',
  icon: 'light',
  group: 'Medir',
  Screen: LightScreen,
};
