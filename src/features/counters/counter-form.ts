import type { Counter } from './settings';

/** What is typed in the form, still as text. */
export interface CounterForm {
  readonly name: string;
  readonly value: string;
  readonly step: string;
  readonly goal: string;
}

export const EMPTY_FORM: CounterForm = { name: '', value: '0', step: '1', goal: '0' };

function whole(typed: string, fallback: number): number {
  const number = Number(typed);

  return typed.trim() === '' || !Number.isFinite(number) ? fallback : Math.round(number);
}

export function toForm({ name, value, step, goal }: Counter): CounterForm {
  return { name, value: String(value), step: String(step), goal: String(goal) };
}

export function fromForm({ name, value, step, goal }: CounterForm, id: number): Counter {
  return {
    id,
    name: name.trim() || 'Contador',
    value: whole(value, 0),
    step: Math.max(1, whole(step, 1)),
    goal: Math.max(0, whole(goal, 0)),
  };
}
