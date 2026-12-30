import type { Feature } from '../feature';
import { LevelScreen } from './level-screen';

export const levelFeature: Feature = {
  id: 'level',
  title: 'Nível e prumo',
  icon: 'bubble',
  group: 'Medir',
  Screen: LevelScreen,
};
