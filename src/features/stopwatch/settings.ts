import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';
import { STOPPED } from './stopwatch';

export const stopwatchSetting = defineSetting(
  'stopwatch',
  z
    .object({ startedAt: z.number().nullable(), accumulated: z.number(), laps: z.array(z.number()).readonly() })
    .catch(STOPPED),
  'record',
);
