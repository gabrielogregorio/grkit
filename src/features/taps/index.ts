import type { Feature } from '../feature';
import { TapsScreen } from './taps-screen';

export const tapsFeature: Feature = {
  id: 'taps',
  title: 'Autoclicker',
  icon: 'taps',
  group: 'Dia a dia',
  Screen: TapsScreen,
};
