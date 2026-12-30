import { useState } from 'react';
import { formatNumber } from '@/shared/format/format-number';
import { SENSOR, findSensor } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { useSampled } from '@/shared/ui/use-sampled';
import { AxisRange } from './axis-range';
import type { CheckProps } from './check';
import { ValueRange } from './value-range';
import { WatchSheet } from './watch-sheet';

const FRAME_MS = 100;
/** Covering the sensor has to take the light down to this share of the brightest reading. */
const COVERED = 0.4;
const ENOUGH_LUX = 10;

interface AxesProps extends CheckProps {
  readonly sensor: number;
  readonly title: string;
  readonly instruction: string;
  readonly unit: string;
  readonly span: number;
}

function AxesTest({ sensor, span, unit, ...sheet }: AxesProps) {
  const [range] = useState(() => new AxisRange());
  useReadings(sensor, 50, (values) => range.add(values));
  const view = useSampled(FRAME_MS, () => range.view(span, unit));

  return <WatchSheet {...sheet} {...view} />;
}

export function AccelerometerTest(props: CheckProps) {
  return (
    <AxesTest
      sensor={SENSOR.accelerometer}
      title="Acelerômetro"
      instruction="Vire o celular em todas as direções."
      unit="m/s²"
      span={8}
      {...props}
    />
  );
}

export function GyroscopeTest(props: CheckProps) {
  return (
    <AxesTest
      sensor={SENSOR.gyroscope}
      title="Giroscópio"
      instruction="Gire o celular nos três eixos."
      unit="rad/s"
      span={2}
      {...props}
    />
  );
}

export function MagnetometerTest(props: CheckProps) {
  return (
    <AxesTest
      sensor={SENSOR.magnetic}
      title="Magnetômetro"
      instruction="Desenhe um 8 no ar com o celular."
      unit="µT"
      span={20}
      {...props}
    />
  );
}

export function LightTest(props: CheckProps) {
  const [range] = useState(() => new ValueRange());
  useReadings(SENSOR.light, 20, ([lux = 0]) => range.add(lux));
  const { low, high, latest } = useSampled(FRAME_MS, () => range.view());

  return (
    <WatchSheet
      title="Sensor de luz"
      instruction="Cubra o topo da tela com a mão e depois descubra."
      reading={latest === null ? '...' : `${formatNumber(latest)} lux`}
      passed={high > ENOUGH_LUX && low < high * COVERED ? `de ${formatNumber(low)} a ${formatNumber(high)} lux` : null}
      {...props}
    />
  );
}

export function ProximityTest(props: CheckProps) {
  const [far] = useState(() => findSensor(SENSOR.proximity)?.range ?? Infinity);
  const [range] = useState(() => new ValueRange());
  useReadings(SENSOR.proximity, 20, ([distance = 0]) => range.add(distance));
  const { low, high, latest } = useSampled(FRAME_MS, () => range.view());
  const place = latest !== null && latest < far ? 'perto' : 'longe';

  return (
    <WatchSheet
      title="Proximidade"
      instruction="Encoste a palma da mão no topo da tela e afaste."
      reading={latest === null ? '...' : place}
      passed={low < far && high >= far ? '' : null}
      {...props}
    />
  );
}
