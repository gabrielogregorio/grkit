import { useEffect, useState } from 'react';
import { axesOf } from '@/shared/math/axes';
import { SENSOR } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { useSampled } from '@/shared/ui/use-sampled';
import type { SeismoOptions } from './settings';
import { Station } from './station';

const FRAME_MS = 50;

export function useStation(options: SeismoOptions) {
  const [station] = useState(() => new Station(options));
  useEffect(() => station.setOptions(options), [station, options]);
  useEffect(() => () => station.close(), [station]);
  const available = useReadings(SENSOR.accelerometer, 100, (values, seconds) => station.read(axesOf(values), seconds));

  return { station, available, view: useSampled(FRAME_MS, () => station.view()) };
}
