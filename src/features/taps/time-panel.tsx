import { Note } from '@/shared/ui/note';
import { NumberField } from '@/shared/ui/number-field';
import { Row } from '@/shared/ui/row';
import { Section } from '@/shared/ui/section';
import { Segmented } from '@/shared/ui/segmented';
import type { TapForm } from './settings';
import { summaryOf } from './summary-of';
import { pressOf } from './tap-form';

const UNITS = [
  ['ms', 'ms'],
  ['s', 's'],
  ['min', 'min'],
] as const;
const STOPS = [
  ['never', 'Pra sempre'],
  ['times', 'Por vezes'],
  ['time', 'Por tempo'],
] as const;

interface Props {
  readonly form: TapForm;
  readonly onChange: (changes: Partial<TapForm>) => void;
}

export function TimePanel({ form, onChange }: Props) {
  const press = pressOf(form);
  const inSequence = form.mode === 'sequence';

  return (
    <>
      <Section>Tempo</Section>
      <NumberField
        label="Intervalo"
        value={form.interval}
        minimum={0.02}
        onChange={(interval) => onChange({ interval })}
      />
      <Segmented options={UNITS} value={form.unit} onChange={(unit) => onChange({ unit })} />
      <Row>
        <NumberField
          label="Espera pra começar (s)"
          value={form.delay}
          minimum={0}
          onChange={(delay) => onChange({ delay })}
        />
        <NumberField
          label={press.label}
          value={press.milliseconds}
          minimum={1}
          onChange={(value) => onChange({ press: { ...form.press, [form.mode]: value } })}
        />
      </Row>
      <Row>
        <NumberField
          label="Variação (± ms)"
          value={form.jitter}
          minimum={0}
          onChange={(jitter) => onChange({ jitter })}
        />
        {inSequence && (
          <NumberField
            label="Pausa entre voltas (s)"
            value={form.cyclePause}
            minimum={0}
            onChange={(cyclePause) => onChange({ cyclePause })}
          />
        )}
      </Row>
      <Section>Parar</Section>
      <Segmented options={STOPS} value={form.stop} onChange={(stop) => onChange({ stop })} />
      {form.stop === 'times' && (
        <NumberField
          label={inSequence ? 'Quantas voltas' : 'Quantas vezes'}
          value={form.times}
          minimum={1}
          onChange={(times) => onChange({ times })}
        />
      )}
      {form.stop === 'time' && (
        <NumberField
          label="Quantos minutos"
          value={form.minutes}
          minimum={0.1}
          onChange={(minutes) => onChange({ minutes })}
        />
      )}
      <Note>{summaryOf(form)}</Note>
    </>
  );
}
