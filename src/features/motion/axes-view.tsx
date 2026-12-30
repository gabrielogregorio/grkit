import { Chart } from '@/shared/chart/chart';
import { formatNumber } from '@/shared/format/format-number';
import { saveText } from '@/shared/phone/save-text';
import { Button } from '@/shared/ui/button';
import { Readouts } from '@/shared/ui/readouts';
import { Row } from '@/shared/ui/row';
import { CHART_SECONDS, type MotionLog, type MotionView } from './motion-log';

interface Props {
  readonly view: MotionView;
  readonly log: MotionLog;
}

export function AxesView({ view, log }: Props) {
  const [x, y, z] = view.vector;
  const record = (): void => {
    if (view.recording) {
      void saveText(`grkit-acelerometro-${Date.now()}.csv`, 'text/csv', log.stopRecording());
    } else {
      log.startRecording();
    }
  };

  return (
    <>
      <Chart
        label="Aceleração em cada eixo"
        points={view.axes}
        colors={['accent', 'ok', 'mark']}
        seconds={CHART_SECONDS}
        minimumSpan={4}
      />
      <Chart
        label="Aceleração total"
        points={view.totals}
        colors={['ink']}
        seconds={CHART_SECONDS}
        minimumSpan={0.5}
        digits={2}
      />
      <Readouts
        values={[
          ['X (m/s²)', formatNumber(x, 2)],
          ['Y (m/s²)', formatNumber(y, 2)],
          ['Z (m/s²)', formatNumber(z, 2)],
          ['Total', `${formatNumber(view.total, 2)} g`],
          ['Pico', `${formatNumber(view.peak, 2)} g`],
          ['Leituras', `${formatNumber(view.rate)} por s`],
        ]}
      />
      <Row>
        <Button label="Zerar pico" onPress={() => log.resetPeak()} />
        <Button label={view.recording ? 'Parar e exportar' : 'Gravar CSV'} onPress={record} />
      </Row>
    </>
  );
}
