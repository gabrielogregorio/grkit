import { useState } from 'react';
import { formatNumber } from '@/shared/format/format-number';
import type { Sensor } from '@/shared/phone/answers';
import { useReadings } from '@/shared/phone/use-readings';
import { ListRow } from '@/shared/ui/list-row';
import { useSampled } from '@/shared/ui/use-sampled';
import { LatestValues } from './latest-values';
import { ONE_SHOT } from './sensor-facts';
import { kindOf } from './sensor-kind';

interface Props {
  readonly sensor: Sensor;
  readonly onPress: () => void;
}

const LIST_HERTZ = 5;
const FRAME_MS = 400;
const SHOWN_AXES = 3;

const short = (value: number): string => formatNumber(value, Math.abs(value) >= 100 ? 0 : 2);

export function SensorRow({ sensor, onPress }: Props) {
  const { name, unit, axes } = kindOf(sensor);
  const [latest] = useState(() => new LatestValues());
  // A one-shot sensor turns itself off when it fires; that belongs to the page of the sensor.
  useReadings(sensor.mode === ONE_SHOT ? null : sensor, LIST_HERTZ, (values) => latest.keep(values));
  const values = useSampled(FRAME_MS, () => latest.view()).slice(0, Math.min(SHOWN_AXES, axes.length));

  return (
    <ListRow
      title={name}
      detail={`${sensor.name}, ${sensor.vendor}`}
      value={values.length === 0 ? '-' : `${values.map(short).join('  ')} ${unit}`.trim()}
      onPress={onPress}
    />
  );
}
