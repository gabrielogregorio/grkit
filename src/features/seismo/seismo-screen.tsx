import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { formatNumber } from '@/shared/format/format-number';
import { useSetting } from '@/shared/settings/use-setting';
import { Button } from '@/shared/ui/button';
import { Readouts } from '@/shared/ui/readouts';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { Segmented } from '@/shared/ui/segmented';
import { StatusText } from '@/shared/ui/status-text';
import { useSampled } from '@/shared/ui/use-sampled';
import { Warning } from '@/shared/ui/warning';
import { isSameDay } from './dates';
import { drawDrum } from './draw-drum';
import { drawNeedle } from './draw-needle';
import { HistorySheet } from './history-sheet';
import { intensity } from './intensity';
import { OptionsSheet } from './options-sheet';
import { RecordSheet } from './record-sheet';
import { SENSITIVITY } from './seismograph';
import { quakesSetting, seismoSetting, type Quake } from './settings';
import { AXES } from './shake';
import { SimulatorSheet } from './simulator-sheet';
import { NEEDLE_SECONDS } from './station';
import { statusOf } from './status-of';
import { useStation } from './use-station';

const VIEWS = [
  ['needle', 'Agulha'],
  ['drum', 'Tambor'],
] as const;
const TODAY_MS = 1000;
const SMALLEST_DRUM_SPAN = 0.06;

export function SeismoScreen() {
  const [options, setOptions] = useSetting(seismoSetting);
  const { station, available, view } = useStation(options);
  const [sheet, setSheet] = useState<'history' | 'simulator' | 'options' | null>(null);
  const [opened, setOpened] = useState<Quake | null>(null);
  const close = (): void => setSheet(null);
  const { roman, name } = intensity(view.highest);
  const today = useSampled(TODAY_MS, () => {
    const now = Date.now();

    return quakesSetting.read().filter(({ id, simulated }) => !simulated && isSameDay(id, now)).length;
  });

  return (
    <Screen fixed keepAwake>
      <Segmented options={VIEWS} value={options.view} onChange={(next) => setOptions({ ...options, view: next })} />
      {!available && <Warning>Este aparelho não tem acelerômetro.</Warning>}
      <Drawing
        label={options.view === 'needle' ? 'Papel com a agulha' : 'Tambor, uma linha por minuto'}
        style={styles.paper}
        draw={(pen, size) => {
          if (options.view === 'needle') {
            drawNeedle(pen, size, {
              samples: view.latest,
              axis: AXES[options.axis].index,
              span: view.span,
              seconds: NEEDLE_SECONDS,
            });
          } else {
            drawDrum(pen, size, view.rows, Math.max(SMALLEST_DRUM_SPAN, SENSITIVITY[options.sensitivity] * 2));
          }
        }}
      />
      <StatusText>{statusOf(view)}</StatusText>
      <Readouts
        values={[
          ['Agora', `${formatNumber(view.now, 3)} m/s²`],
          ['Pico', `${formatNumber(view.highest, 3)} m/s²`],
          ['Intensidade no pico', `${roman}, ${name}`],
          ['Tremores hoje', String(today)],
        ]}
      />
      <Row>
        <Button label="Histórico" kind="primary" onPress={() => setSheet('history')} />
        <Button label="Simular" onPress={() => setSheet('simulator')} />
        <Button label="Ajustes" onPress={() => setSheet('options')} />
      </Row>
      {sheet === 'history' && (
        <HistorySheet
          onClose={close}
          onOpen={(quake) => {
            close();
            setOpened(quake);
          }}
        />
      )}
      {sheet === 'simulator' && <SimulatorSheet onChoose={(peak) => station.simulate(peak)} onClose={close} />}
      {sheet === 'options' && (
        <OptionsSheet options={options} station={station} onChange={setOptions} onClose={close} />
      )}
      {opened && <RecordSheet quake={opened} onClose={() => setOpened(null)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({ paper: { borderRadius: 10, flex: 1, minHeight: 200, overflow: 'hidden' } });
