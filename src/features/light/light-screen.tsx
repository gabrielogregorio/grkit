import { Chart } from '@/shared/chart/chart';
import { formatNumber, formatReading } from '@/shared/format/format-number';
import { BigNumber } from '@/shared/ui/big-number';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { Screen } from '@/shared/ui/screen';
import { StatusText } from '@/shared/ui/status-text';
import { Warning } from '@/shared/ui/warning';
import { exposureValue } from './exposure-value';
import { CHART_SECONDS } from './light-log';
import { placeName } from './place-name';
import { useLight } from './use-light';

export function LightScreen() {
  const { lux, low, high, mean, points, channels, available, reset } = useLight();

  return (
    <Screen keepAwake>
      {!available && <Warning>Este aparelho não tem sensor de luz.</Warning>}
      <BigNumber value={formatReading(lux, lux !== null && lux < 10 ? 1 : 0)} unit="lux" />
      <StatusText>{lux === null ? 'Esperando o sensor' : placeName(lux)}</StatusText>
      <Chart
        label="Luz nos últimos 30 segundos"
        points={points}
        colors={['warn']}
        seconds={CHART_SECONDS}
        minimumSpan={20}
        digits={0}
        floor={0}
      />
      <Readouts
        values={[
          ['Mínima', formatReading(low)],
          ['Máxima', formatReading(high)],
          ['Média', formatReading(mean)],
          ['Exposição (EV 100)', formatReading(lux === null ? null : exposureValue(lux), 1)],
          // Samsung does not document this sensor, so the raw channels go without a unit.
          ...(channels ? [['Canais Samsung', channels.map((value) => formatNumber(value)).join(' / ')] as const] : []),
        ]}
      />
      <Button label="Zerar mínima e máxima" onPress={reset} />
      <Note>O sensor fica no topo da tela. Aponte a tela para onde a luz chega e não faça sombra com a mão.</Note>
    </Screen>
  );
}
