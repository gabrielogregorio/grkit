import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

export const targetSetting = defineSetting('compassTarget', z.number().nullable().catch(null));
export const northSetting = defineSetting('north', z.enum(['magnetic', 'true']).catch('magnetic'));
