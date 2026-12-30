import * as z from 'zod';
import { CHANNEL_FIELDS } from '@/shared/morse/channels';
import { defineSetting } from '@/shared/settings/define-setting';
import { formOf } from '@/shared/settings/form-of';
import { listOf } from '@/shared/settings/list-of';
import type { Message } from './morse-reader';

const ReceivedMessage = z.object({ text: z.string(), unit: z.number(), time: z.number() });
export type ReceivedMessage = z.infer<typeof ReceivedMessage>;

const KEPT_MESSAGES = 100;

export const morseSetting = defineSetting(
  'morse',
  formOf({
    ...CHANNEL_FIELDS,
    text: z.string().catch('SOS'),
    /** Length of a dot in milliseconds. */
    unit: z.number().catch(200),
    repeat: z.boolean().catch(false),
    /** Listens only to the pitch this app sends. */
    onlyTone: z.boolean().catch(false),
  }),
);
export type MorseOptions = ReturnType<typeof morseSetting.read>;
export const morseLogSetting = defineSetting('morseLog', listOf(ReceivedMessage).catch([]), 'record');
export const morseCameraSetting = defineSetting('morseCameraId', z.string().catch(''));

export function rememberMessage({ text, unit }: Message): void {
  morseLogSetting.write([{ text, unit, time: Date.now() }, ...morseLogSetting.read()].slice(0, KEPT_MESSAGES));
}
