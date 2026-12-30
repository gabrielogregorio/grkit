import type { ComponentType } from 'react';
import type { IconName } from '@/shared/ui/icon';

export type Group = 'Medir' | 'Movimento' | 'Dia a dia' | 'Testar o celular';

export interface Feature {
  readonly id: string;
  readonly title: string;
  readonly icon: IconName;
  readonly group: Group;
  readonly Screen: ComponentType;
}
