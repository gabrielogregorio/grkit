import type { Feature } from '../feature';
import { MotionScreen } from './motion-screen';

export const motionFeature: Feature = {
  id: 'motion',
  title: 'Acelerômetro',
  icon: 'motion',
  group: 'Movimento',
  Screen: MotionScreen,
};
