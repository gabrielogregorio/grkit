import * as z from 'zod';
import { defineSetting } from '@/shared/settings/define-setting';
import { listOf } from '@/shared/settings/list-of';

const CounterRecord = z.object({
  id: z.number(),
  name: z.string(),
  value: z.number(),
  step: z.number().catch(1),
  /** Zero is no goal. */
  goal: z.number().catch(0),
});
export type Counter = z.output<typeof CounterRecord>;

export const countersSetting = defineSetting(
  'counters',
  listOf(CounterRecord).catch([{ id: 1, name: 'Contador', value: 0, step: 1, goal: 0 }]),
  'record',
);
