import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

export const modeSetting = defineSetting('soundMode', z.enum(['level', 'tuner']).catch('level'));
/** Added to the reading, in dB. */
export const correctionSetting = defineSetting('soundCorrection', z.number().catch(0), 'calibration');
/** Frequency of the A above middle C. */
export const tuningSetting = defineSetting('tuningReference', z.enum(['440', '432', '415']).catch('440'));
