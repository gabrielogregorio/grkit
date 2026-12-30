import { useState } from 'react';
import { parseTyped } from '@/shared/format/parse-typed';
import { Field } from './field';

interface Props {
  readonly label: string;
  readonly value: number;
  readonly minimum: number;
  readonly onChange: (value: number) => void;
}

/** What is typed only counts when the person leaves the field, so a half-typed number is never used. */
export function NumberField({ label, value, minimum, onChange }: Props) {
  const [typed, setTyped] = useState<string | null>(null);
  const finish = (): void => {
    if (typed !== null) {
      const wanted = parseTyped(typed);
      onChange(Number.isFinite(wanted) ? Math.max(minimum, wanted) : value);
      setTyped(null);
    }
  };

  return (
    <Field decimal label={label} value={typed ?? String(value).replace('.', ',')} onChange={setTyped} onDone={finish} />
  );
}
