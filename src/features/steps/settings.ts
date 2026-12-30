import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

const Session = z.object({
  /** Steps of the phone counter when the session began. */
  start: z.number(),
  /** Moment in milliseconds. */
  at: z.number(),
  /** The counter had not answered yet when it was asked to begin. */
  pending: z.boolean().catch(false),
});
export type StepSession = z.infer<typeof Session>;

export const USUAL_HEIGHT = 170;
export const heightSetting = defineSetting('heightCm', z.number().catch(USUAL_HEIGHT), 'record');
export const sessionSetting = defineSetting('stepSession', Session.nullable().catch(null), 'record');
