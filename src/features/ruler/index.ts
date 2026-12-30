import type { Feature } from '../feature';
import { RulerScreen } from './ruler-screen';

export const rulerFeature: Feature = {
  id: 'ruler',
  title: 'Régua',
  icon: 'ruler',
  group: 'Medir',
  Screen: RulerScreen,
};
