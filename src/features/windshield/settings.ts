import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';
import { formOf } from '@/shared/settings/form-of';

export const windshieldSetting = defineSetting(
  'windshield',
  formOf({
    color: z.enum(['green', 'cyan', 'amber', 'white', 'red']).catch('green'),
    light: z.enum(['auto', 'max', 'night']).catch('auto'),
    /** Direction, clock and distance under the speed. */
    details: z.boolean().catch(true),
    mirrored: z.boolean().catch(true),
    turned: z.boolean().catch(false),
  }),
);
export type WindshieldOptions = ReturnType<typeof windshieldSetting.read>;
