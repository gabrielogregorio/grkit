import type { Feature } from '../feature';
import { StepsScreen } from './steps-screen';

export const stepsFeature: Feature = {
  id: 'steps',
  title: 'Passos',
  icon: 'steps',
  group: 'Movimento',
  Screen: StepsScreen,
};
