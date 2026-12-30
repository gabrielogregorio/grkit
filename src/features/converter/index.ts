import type { Feature } from '../feature';
import { ConverterScreen } from './converter-screen';

export const converterFeature: Feature = {
  id: 'converter',
  title: 'Conversor',
  icon: 'converter',
  group: 'Dia a dia',
  Screen: ConverterScreen,
};
