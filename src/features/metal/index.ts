import type { Feature } from '../feature';
import { MetalScreen } from './metal-screen';

export const metalFeature: Feature = {
  id: 'metal',
  title: 'Metais',
  icon: 'metal',
  group: 'Medir',
  Screen: MetalScreen,
};
