import type { Feature } from '../feature';
import { TimerScreen } from './timer-screen';

export const timerFeature: Feature = {
  id: 'timer',
  title: 'Timer',
  icon: 'timer',
  group: 'Dia a dia',
  Screen: TimerScreen,
};
