import type { Feature } from '../feature';
import { CountersScreen } from './counters-screen';

export const countersFeature: Feature = {
  id: 'counters',
  title: 'Contadores',
  icon: 'counter',
  group: 'Dia a dia',
  Screen: CountersScreen,
};
