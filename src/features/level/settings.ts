import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

/** Error of the phone itself, in degrees: lying down (x, y) and standing on an edge. */
export interface Offsets {
  readonly x: number;
  readonly y: number;
  readonly edge: number;
}
export const NO_OFFSETS: Offsets = { x: 0, y: 0, edge: 0 };

export const viewSetting = defineSetting('levelView', z.enum(['bubble', 'edge', 'plumb']).catch('bubble'));
export const unitSetting = defineSetting('levelUnit', z.enum(['degrees', 'percent', 'mm']).catch('degrees'));
export const rangeSetting = defineSetting('bubbleRange', z.enum(['3', '10', '45']).catch('10'));
export const feedbackSetting = defineSetting('levelFeedback', z.boolean().catch(true));
export const offsetsSetting = defineSetting(
  'levelOffsets',
  z.object({ x: z.number(), y: z.number(), edge: z.number() }).catch(NO_OFFSETS),
  'calibration',
);
