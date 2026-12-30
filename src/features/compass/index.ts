import type { Feature } from '../feature';
import { CompassScreen } from './compass-screen';

export const compassFeature: Feature = {
  id: 'compass',
  title: 'Bússola',
  icon: 'compass',
  group: 'Medir',
  Screen: CompassScreen,
};
