import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';
import { formOf } from '@/shared/settings/form-of';

const percent = (standard: number) => z.number().min(0).max(100).catch(standard);
const minuteOfDay = (standard: number) => z.number().min(0).max(1439).catch(standard);

export const nightSetting = defineSetting(
  'night',
  formOf({
    mode: z.enum(['manual', 'hours', 'sun']).catch('manual'),
    tone: percent(40),
    intensity: percent(70),
    dim: percent(10),
    /** Minutes of the day. */
    startMinute: minuteOfDay(20 * 60),
    endMinute: minuteOfDay(6 * 60),
    smooth: z.boolean().catch(true),
  }),
);
export type NightForm = ReturnType<typeof nightSetting.read>;
