import { useState } from 'react';
import type { Vector } from '@/shared/math/types';
import { SENSOR, findSensor } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { useSampled } from '@/shared/ui/use-sampled';
import { LightLog } from './light-log';

const TICK_MS = 100;

export function useLight() {
  const [log] = useState(() => new LightLog());
  const [channels, setChannels] = useState<Vector | null>(null);
  const available = useReadings(SENSOR.light, 20, ([lux = 0]) => log.read(lux));
  useReadings(findSensor(SENSOR.samsungColor), 5, (values) => setChannels(values.slice(0, 3)));
  const view = useSampled(TICK_MS, () => {
    log.tick(performance.now() / 1000);

    return log.view();
  });

  return { ...view, channels, available, reset: () => log.reset() };
}
