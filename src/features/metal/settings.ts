import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';
import { formOf } from '@/shared/settings/form-of';
import { METAL_DEFAULTS } from './metal-options';

export const metalSetting = defineSetting(
  'metal',
  formOf({
    threshold: z.number().catch(METAL_DEFAULTS.threshold),
    ignoreTurns: z.boolean().catch(METAL_DEFAULTS.ignoreTurns),
    follow: z.boolean().catch(METAL_DEFAULTS.follow),
    sound: z.boolean().catch(METAL_DEFAULTS.sound),
    vibrate: z.boolean().catch(METAL_DEFAULTS.vibrate),
  }),
);
