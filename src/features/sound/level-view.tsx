import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Chart } from '@/shared/chart/chart';
import { Drawing } from '@/shared/drawing/drawing';
import { formatReading } from '@/shared/format/format-number';
import { useSetting } from '@/shared/settings/use-setting';
import { useMicrophone } from '@/shared/sound/use-microphone';
import { useTheme } from '@/shared/theme/use-theme';
import { BigNumber } from '@/shared/ui/big-number';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { Row } from '@/shared/ui/row';
import { StatusText } from '@/shared/ui/status-text';
import { toast } from '@/shared/ui/toast';
import { useSampled } from '@/shared/ui/use-sampled';
import { CorrectionSheet, signed } from './correction-sheet';
import { drawSpectrum } from './draw-spectrum';
import { CHART_SECONDS, LevelLog } from './level-log';
import { placeName } from './place-name';
import { correctionSetting } from './settings';

const FRAME_MS = 50;

export function LevelView() {
  const { palette } = useTheme();
  const [log] = useState(() => new LevelLog());
  const [since, setSince] = useState(() => Date.now());
  const [correction, setCorrection] = useSetting(correctionSetting);
  const [correcting, setCorrecting] = useState(false);
  useMicrophone((samples, source) => log.hear(samples, source, correction, performance.now() / 1000));
  const { level, peak, mean, strongest, bins, points } = useSampled(FRAME_MS, () => log.view());
  const restart = (): void => {
    log.reset();
    setSince(Date.now());
  };

  return (
    <>
      <BigNumber value={formatReading(level)} unit="dBA" />
      <StatusText>{level === null ? 'Esperando o microfone' : placeName(level)}</StatusText>
      <Chart
        label="Som nos últimos 30 segundos"
        points={points}
        colors={['accent']}
        seconds={CHART_SECONDS}
        minimumSpan={30}
        digits={0}
        floor={0}
      />
      <Drawing
        label="Som por frequência"
        style={[styles.spectrum, { backgroundColor: palette.well }]}
        draw={(pen, size) => drawSpectrum(pen, size, bins, palette)}
      />
      <Readouts
        values={[
          ['Pico', `${formatReading(peak)} dBA`],
          ['Média (Leq)', `${formatReading(mean)} dBA`],
          ['Tom mais forte', `${formatReading(strongest)} Hz`],
        ]}
      />
      <Note>{`Pico e média desde ${new Date(since).toLocaleTimeString('pt-BR')}`}</Note>
      <Row>
        <Button
          label="Zerar pico e média"
          onPress={() => {
            restart();
            toast('Pico, média e gráfico recomeçaram agora.');
          }}
        />
        <Button
          label={correction === 0 ? 'Corrigir' : `Corrigir (${signed(correction)})`}
          onPress={() => setCorrecting(true)}
        />
      </Row>
      <Note>
        Leitura aproximada pela sensibilidade que o Android exige do microfone. O erro típico passa de 5 dB e barulho
        muito alto satura. Não vale como laudo.
      </Note>
      {correcting && (
        <CorrectionSheet
          level={level}
          correction={correction}
          onClose={() => setCorrecting(false)}
          onChange={(next) => {
            setCorrection(next);
            restart();
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({ spectrum: { borderRadius: 10, height: 170, overflow: 'hidden', width: '100%' } });
