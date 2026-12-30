import { useState } from 'react';
import { Smoother } from '@/shared/math/smoother';
import { SENSOR } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { useSampled } from '@/shared/ui/use-sampled';
import { wantedBrightness } from './brightness';
import type { WindshieldOptions } from './settings';

const TICK_MS = 500;
const STEP = 0.02;

/** Brightness that follows the light of the road without flickering at each pole. */
export function useScreenLight(light: WindshieldOptions['light']): number {
  const [lux, setLux] = useState<number | null>(null);
  const [smoother] = useState(() => new Smoother(3));
  useReadings(SENSOR.light, 5, ([value = 0]) => setLux(value));

  return useSampled(TICK_MS, () => {
    const [level = 1] = smoother.add([wantedBrightness(light, lux)], performance.now() / 1000);

    return Math.round(level / STEP) * STEP;
  });
}
