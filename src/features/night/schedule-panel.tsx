import { router } from 'expo-router';
import { placeSource, type Place } from '@/shared/location/last-place';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Section } from '@/shared/ui/section';
import { Segmented } from '@/shared/ui/segmented';
import { SwitchRow } from '@/shared/ui/switch-row';
import { ClockButton } from './clock-button';
import type { NightForm } from './settings';

const MODES = [
  ['manual', 'Manual'],
  ['hours', 'Por horário'],
  ['sun', 'Pelo sol'],
] as const;

interface Props {
  readonly form: NightForm;
  readonly place: Place | null;
  readonly onChange: (changes: Partial<NightForm>) => void;
}

export function SchedulePanel({ form, place, onChange }: Props) {
  return (
    <>
      <Section>Quando</Section>
      <Segmented options={MODES} value={form.mode} onChange={(mode) => onChange({ mode })} />
      {form.mode === 'manual' && <Note>Fica ligado até você desligar.</Note>}
      {form.mode === 'hours' && (
        <Row>
          <ClockButton label="Liga às" value={form.startMinute} onChange={(startMinute) => onChange({ startMinute })} />
          <ClockButton label="Desliga às" value={form.endMinute} onChange={(endMinute) => onChange({ endMinute })} />
        </Row>
      )}
      {form.mode === 'sun' && (
        <>
          <Note>
            {place
              ? `Liga ao anoitecer e desliga ao amanhecer, calculado sem internet com a posição ${placeSource(place)}.`
              : 'Falta saber onde você está para calcular o pôr do sol.'}
          </Note>
          <Button
            label={place ? 'Mudar posição' : 'Escolher posição'}
            kind={place ? 'plain' : 'primary'}
            onPress={() => router.push('/map')}
          />
        </>
      )}
      {form.mode !== 'manual' && (
        <SwitchRow label="Entrar e sair aos poucos" on={form.smooth} onChange={(smooth) => onChange({ smooth })} />
      )}
    </>
  );
}
