import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

export const targetSetting = defineSetting('compassTarget', z.number().nullable().catch(null));
