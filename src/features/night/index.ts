import type { Feature } from '../feature';
import { NightScreen } from './night-screen';

export const nightFeature: Feature = {
  id: 'night',
  title: 'Luz noturna',
  icon: 'moon',
  group: 'Dia a dia',
  Screen: NightScreen,
};
