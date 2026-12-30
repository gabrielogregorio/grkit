import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

export const converterSetting = defineSetting(
  'converter',
  z
    .object({ group: z.string(), from: z.string(), amount: z.string() })
    .catch({ group: 'Comprimento', from: 'cm', amount: '1' }),
);
