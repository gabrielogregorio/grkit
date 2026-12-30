import type { Feature } from '../feature';
import { MapScreen } from './map-screen';

export const mapFeature: Feature = {
  id: 'map',
  title: 'Mapa e posição',
  icon: 'map',
  group: 'Medir',
  Screen: MapScreen,
};
