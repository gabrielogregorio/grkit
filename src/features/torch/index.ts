import type { Feature } from '../feature';
import { TorchScreen } from './torch-screen';

export const torchFeature: Feature = {
  id: 'torch',
  title: 'Lanterna',
  icon: 'torch',
  group: 'Dia a dia',
  Screen: TorchScreen,
};
