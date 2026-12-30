import type { Feature } from '../feature';
import { StopwatchScreen } from './stopwatch-screen';

export const stopwatchFeature: Feature = {
  id: 'stopwatch',
  title: 'Cronômetro',
  icon: 'stopwatch',
  group: 'Dia a dia',
  Screen: StopwatchScreen,
};
