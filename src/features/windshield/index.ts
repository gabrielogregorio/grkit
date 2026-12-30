import type { Feature } from '../feature';
import { WindshieldScreen } from './windshield-screen';

export const windshieldFeature: Feature = {
  id: 'windshield',
  title: 'Para-brisa',
  icon: 'windshield',
  group: 'Movimento',
  Screen: WindshieldScreen,
};
