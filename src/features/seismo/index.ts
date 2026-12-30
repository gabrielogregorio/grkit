import type { Feature } from '../feature';
import { SeismoScreen } from './seismo-screen';

export const seismoFeature: Feature = {
  id: 'seismo',
  title: 'Sismógrafo',
  icon: 'seismo',
  group: 'Movimento',
  Screen: SeismoScreen,
};
