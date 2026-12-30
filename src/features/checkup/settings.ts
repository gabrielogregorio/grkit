import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';

const Result = z.object({ verdict: z.enum(['pass', 'fail', 'absent']), detail: z.string().catch('') });
export type Result = z.infer<typeof Result>;
export type Verdict = Result['verdict'];
export type Results = Readonly<Record<string, Result>>;

export const checkupSetting = defineSetting('checkup', z.record(z.string(), Result).catch({}), 'record');
