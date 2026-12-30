import { parseTyped } from '@/shared/format/parse-typed';
import { unitsOf } from './units';

export interface Conversion {
  readonly unit: string;
  readonly value: string;
}

/** The typed amount in every other unit of the group. */
export function convert(group: string, from: string, typed: string): Conversion[] {
  const units = unitsOf(group);
  const base = units.find(({ name }) => name === from)?.toBase(parseTyped(typed)) ?? NaN;

  return units
    .filter(({ name }) => name !== from)
    .map(({ name, fromBase }) => ({
      unit: name,
      value: Number.isFinite(base) ? fromBase(base).toLocaleString('pt-BR', { maximumSignificantDigits: 7 }) : '-',
    }));
}
