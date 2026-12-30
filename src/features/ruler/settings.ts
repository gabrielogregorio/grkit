import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

export const modeSetting = defineSetting('rulerMode', z.enum(['length', 'area', 'angle']).catch('length'));
export type RulerMode = ReturnType<typeof modeSetting.read>;

/** Correction of the screen density that the maker declares. */
export const scaleSetting = defineSetting('rulerScale', z.number().positive().catch(1), 'calibration');
