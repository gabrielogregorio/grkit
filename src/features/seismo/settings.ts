import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';
import { formOf } from '@/shared/settings/form-of';
import { listOf } from '@/shared/settings/list-of';

export const Quake = z.object({
  /** Moment in milliseconds. */
  id: z.number(),
  duration: z.number(),
  peak: z.number(),
  frequency: z.number(),
  simulated: z.boolean().catch(false),
});
export type Quake = z.infer<typeof Quake>;

export const quakesSetting = defineSetting('quakes', listOf(Quake).catch([]), 'record');
export const seismoSetting = defineSetting(
  'seismo',
  formOf({
    view: z.enum(['needle', 'drum']).catch('needle'),
    axis: z.enum(['z', 'x', 'y']).catch('z'),
    sensitivity: z.enum(['high', 'medium', 'low']).catch('medium'),
    alarm: z.boolean().catch(false),
  }),
);
export type SeismoOptions = ReturnType<typeof seismoSetting.read>;
