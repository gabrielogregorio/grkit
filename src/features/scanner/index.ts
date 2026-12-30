import type { Feature } from '../feature';
import { ScannerScreen } from './scanner-screen';

export const scannerFeature: Feature = {
  id: 'scanner',
  title: 'Leitor de códigos',
  icon: 'scanner',
  group: 'Dia a dia',
  Screen: ScannerScreen,
};
