import * as z from 'zod';
import { ScannedCode } from '@/shared/phone/answers';
import { defineSetting } from '@/shared/settings/define-setting';
import { listOf } from '@/shared/settings/list-of';

export const ReadCode = ScannedCode.extend({ time: z.number() });
export type ReadCode = z.infer<typeof ReadCode>;

const HISTORY_LIMIT = 300;

export const codesSetting = defineSetting('codes', listOf(ReadCode).catch([]), 'record');
/** Keeps reading one after the other, instead of stopping to show each code. */
export const severalSetting = defineSetting('codesSeveral', z.boolean().catch(false));
export const scannerCameraSetting = defineSetting('scannerCameraId', z.string().catch(''));

/** Puts the code at the top of the history, once. */
export function rememberCode({ text, format }: ScannedCode): ReadCode {
  const entry = { text, format, time: Date.now() };
  codesSetting.write([entry, ...codesSetting.read().filter((old) => old.text !== text)].slice(0, HISTORY_LIMIT));

  return entry;
}
