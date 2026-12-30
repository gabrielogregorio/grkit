import { useEffect, useState } from 'react';
import { Chart } from '@/shared/chart/chart';
import { formatNumber, formatReading } from '@/shared/format/format-number';
import type { Sensor } from '@/shared/phone/answers';
import { saveText } from '@/shared/phone/save-text';
import { Button } from '@/shared/ui/button';
import { Facts } from '@/shared/ui/facts';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { Sheet } from '@/shared/ui/sheet';
import { useSampled } from '@/shared/ui/use-sampled';
import { Warning } from '@/shared/ui/warning';
import { ACCURACIES, factsOf, noticeFor } from './sensor-facts';
import { kindOf } from './sensor-kind';
import { SensorLog } from './sensor-log';

interface Props {
  readonly sensor: Sensor;
  readonly onClose: () => void;
}

const FRAME_MS = 100;
const COLORS = ['accent', 'ok', 'mark'] as const;
const STEPS_UNIT = 'passos';

export function SensorSheet({ sensor, onClose }: Props) {
  const { name, unit, axes } = kindOf(sensor);
  const [log] = useState(() => new SensorLog(sensor));
  const [recording, setRecording] = useState(false);
  useEffect(() => log.listen(), [log]);
  const { accepted, accuracy, latest, points, rate, summary } = useSampled(FRAME_MS, () => log.view());
  const notice = noticeFor(sensor, accepted);
  const digits = unit === STEPS_UNIT ? 0 : 3;
  const record = (): void => {
    if (recording) {
      void saveText(`grkit-sensor-${sensor.type}-${Date.now()}.csv`, 'text/csv', log.stopRecording());
    } else {
      log.startRecording();
    }
    setRecording(!recording);
  };

  return (
    <Sheet title={name} onClose={onClose}>
      {notice !== null && <Warning>{notice}</Warning>}
      <Readouts
        values={axes.map((axis, index) => [
          unit ? `${axis} (${unit})` : axis,
          formatReading(latest?.[index] ?? null, digits),
        ])}
      />
      <Chart
        label={`Gráfico de ${name}`}
        points={points}
        colors={COLORS.slice(0, axes.length)}
        seconds={log.seconds}
        minimumSpan={0.02}
        digits={2}
      />
      <Button label={recording ? 'Parar e exportar' : 'Gravar CSV'} on={recording} onPress={record} />
      <Note>{`Resumo de ${axes[0] ?? name}`}</Note>
      <Readouts
        values={[
          ['Leituras por segundo', rate === null ? '-' : formatNumber(rate, log.fast ? 0 : 1)],
          ['Mínimo', formatReading(summary?.minimum ?? null, 3)],
          ['Máximo', formatReading(summary?.maximum ?? null, 3)],
          ['Média', formatReading(summary?.mean ?? null, 3)],
          ['Ruído (desvio)', formatReading(summary?.deviation ?? null, 3)],
          ['Precisão', accuracy === null ? '-' : (ACCURACIES[accuracy] ?? '-')],
        ]}
      />
      <Facts values={factsOf(sensor, unit)} />
      <Button label="Fechar" kind="primary" onPress={onClose} />
    </Sheet>
  );
}
