import type { Feature } from '../feature';
import { MorseScreen } from './morse-screen';

export const morseFeature: Feature = {
  id: 'morse',
  title: 'Morse',
  icon: 'morse',
  group: 'Dia a dia',
  Screen: MorseScreen,
};
