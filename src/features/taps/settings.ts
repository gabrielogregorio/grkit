import * as z from 'zod';
import { TapPlan } from '@/shared/phone/answers';
import { defineSetting } from '@/shared/settings/define-setting';
import { formOf } from '@/shared/settings/form-of';

const Mode = TapPlan.shape.mode;
export type TapMode = z.infer<typeof Mode>;

export const tapsSetting = defineSetting(
  'taps',
  formOf({
    mode: Mode.catch('single'),
    /** In seconds. */
    delay: z.number().catch(3),
    interval: z.number().catch(1),
    unit: z.enum(['ms', 's', 'min']).catch('s'),
    /** In milliseconds. */
    jitter: z.number().catch(0),
    /** How long each mode keeps the finger down, in milliseconds. */
    press: z.partialRecord(Mode, z.number()).catch({}),
    /** In seconds. */
    cyclePause: z.number().catch(0),
    stop: z.enum(['never', 'times', 'time']).catch('never'),
    times: z.number().catch(100),
    minutes: z.number().catch(5),
  }),
);
export type TapForm = ReturnType<typeof tapsSetting.read>;
