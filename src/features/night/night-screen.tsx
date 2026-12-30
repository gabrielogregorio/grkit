import { formatNumber } from '@/shared/format/format-number';
import { nativePhone } from '@/shared/phone/native-phone';
import { AccessCard } from '@/shared/ui/access-card';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { Slider } from '@/shared/ui/slider';
import { StatusText } from '@/shared/ui/status-text';
import { SchedulePanel } from './schedule-panel';
import type { NightForm } from './settings';
import { statusText, toneName } from './texts';
import { useNight } from './use-night';

const PRESETS = [
  { name: 'Leve', tone: 15, intensity: 45, dim: 0 },
  { name: 'Noite', tone: 40, intensity: 70, dim: 10 },
  { name: 'Leitura', tone: 55, intensity: 85, dim: 35 },
  { name: 'Vermelho', tone: 100, intensity: 100, dim: 40 },
];
/** Above this the screen would be too dark to find the way back. */
const DARKEST = 75;

export function NightScreen() {
  const { form, setForm, place, state } = useNight();
  const change = (changes: Partial<NightForm>): void => setForm({ ...form, ...changes });
  const status = statusText(state, form.mode);

  return (
    <Screen>
      {state.allowed ? (
        <Button
          label={state.enabled ? 'Desligar filtro' : 'Ligar filtro'}
          kind={state.enabled ? 'plain' : 'primary'}
          onPress={() => void nativePhone.nightEnable(!state.enabled)}
        />
      ) : (
        <AccessCard />
      )}
      {status !== null && <StatusText>{status}</StatusText>}
      <Row>
        {PRESETS.map(({ name, ...levels }) => (
          <Button
            key={name}
            label={name}
            on={form.tone === levels.tone && form.intensity === levels.intensity && form.dim === levels.dim}
            onPress={() => change(levels)}
          />
        ))}
      </Row>
      <Slider
        label="Cor"
        shown={toneName(form.tone)}
        value={form.tone}
        minimum={0}
        maximum={100}
        onChange={(tone) => change({ tone })}
      />
      <Slider
        label="Intensidade"
        shown={`${form.intensity}%`}
        value={form.intensity}
        minimum={0}
        maximum={100}
        onChange={(intensity) => change({ intensity })}
      />
      <Slider
        label="Escurecer"
        shown={`${form.dim}%`}
        value={form.dim}
        minimum={0}
        maximum={DARKEST}
        onChange={(dim) => change({ dim })}
      />
      <Note>{`Corta cerca de ${formatNumber(state.blueCut * 100)}% da luz azul de uma tela branca.`}</Note>
      <SchedulePanel form={form} place={place} onChange={change} />
      <Note>
        Escurecer vai abaixo do brilho mínimo do celular. O filtro pode sair nos prints. Não ligue junto com o conforto
        ocular do sistema, os dois somam.
      </Note>
      <Note>Para ligar sem abrir o app: widget Luz noturna na tela inicial ou o botão nas configurações rápidas.</Note>
    </Screen>
  );
}
