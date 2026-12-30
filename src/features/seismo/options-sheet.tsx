import { saveText } from '@/shared/phone/save-text';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Segmented } from '@/shared/ui/segmented';
import { Sheet } from '@/shared/ui/sheet';
import { SwitchRow } from '@/shared/ui/switch-row';
import { toast } from '@/shared/ui/toast';
import { stamp } from './dates';
import { samplesCsv } from './samples-text';
import type { SeismoOptions } from './settings';
import { AXES } from './shake';
import type { Station } from './station';

const SENSITIVITIES = [
  ['high', 'Alta'],
  ['medium', 'Média'],
  ['low', 'Baixa'],
] as const;
const AXIS_CHOICES = [
  ['z', AXES.z.name],
  ['x', AXES.x.name],
  ['y', AXES.y.name],
] as const;

interface Props {
  readonly options: SeismoOptions;
  readonly station: Station;
  readonly onChange: (options: SeismoOptions) => void;
  readonly onClose: () => void;
}

export function OptionsSheet({ options, station, onChange, onClose }: Props) {
  const download = (): void => {
    const { samples, clock } = station.recording();
    if (samples.length === 0) {
      toast('Ainda sem leitura.');
    } else {
      void saveText(`grkit-sismografo-${stamp(Date.now())}.csv`, 'text/csv', samplesCsv(samples, clock));
    }
  };

  return (
    <Sheet title="Ajustes do sismógrafo" onClose={onClose}>
      <Note>Sensibilidade</Note>
      <Segmented
        options={SENSITIVITIES}
        value={options.sensitivity}
        onChange={(sensitivity) => onChange({ ...options, sensitivity })}
      />
      <Note>Eixo no papel</Note>
      <Segmented options={AXIS_CHOICES} value={options.axis} onChange={(axis) => onChange({ ...options, axis })} />
      <SwitchRow
        label="Apitar quando começar um tremor"
        on={options.alarm}
        onChange={(alarm) => onChange({ ...options, alarm })}
      />
      <Button
        label="Zerar pico"
        onPress={() => {
          station.resetPeak();
          toast('Pico zerado');
        }}
      />
      <Button label="Baixar últimos 10 minutos (CSV)" onPress={download} />
      <Note>
        Deixe o celular deitado em mesa firme ou no chão. Grava sozinho enquanto esta tela estiver aberta. A intensidade
        é a do lugar onde o celular está: a magnitude (Richter) depende da distância e só sai com várias estações. Não é
        alerta de terremoto.
      </Note>
      <Button label="Pronto" kind="primary" onPress={onClose} />
    </Sheet>
  );
}
